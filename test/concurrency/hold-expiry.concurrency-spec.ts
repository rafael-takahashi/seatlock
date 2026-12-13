import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import { Job, Queue } from 'bullmq';
import { SWEEP_EXPIRED_HOLDS } from '../../src/holds/hold-jobs';
import { Hold } from '../../src/holds/hold.entity';
import { HoldsProcessor } from '../../src/holds/holds.processor';
import { PessimisticHoldsRepository } from '../../src/holds/pessimistic-holds.repository';
import { TypeOrmHoldExpiryRepository } from '../../src/holds/typeorm-hold-expiry.repository';
import { SendConfirmationData } from '../../src/notifications/confirmation-jobs';
import { OrdersService } from '../../src/orders/orders.service';
import { TypeOrmOrdersRepository } from '../../src/orders/typeorm-orders.repository';
import { User } from '../../src/users/user.entity';
import {
  connectWarm,
  createEventWithSeats,
  createUsers,
  resetData,
} from './fixtures';

const RACE_ROUNDS = 20;

describe('Hold expiry', () => {
  let dataSource: DataSource;
  let expiry: TypeOrmHoldExpiryRepository;
  let orders: OrdersService;
  let user: User;

  beforeAll(async () => {
    dataSource = await connectWarm();
    expiry = new TypeOrmHoldExpiryRepository(dataSource);
    orders = new OrdersService(new TypeOrmOrdersRepository(dataSource), {
      add: jest.fn(),
    } as unknown as Queue<SendConfirmationData>);
  });

  beforeEach(async () => {
    await resetData(dataSource);
    [user] = await createUsers(dataSource, 1);
  });

  afterAll(async () => {
    await dataSource.destroy();
  });

  async function createHold(expiresInMs = 60_000): Promise<Hold> {
    const { event, seats } = await createEventWithSeats(dataSource, 2);
    const result = await new PessimisticHoldsRepository(dataSource).holdSeats({
      userId: user.id,
      eventId: event.id,
      seatIds: seats.map((seat) => seat.id),
      expiresAt: new Date(Date.now() + expiresInMs),
    });
    if (!result.ok) {
      throw new Error(`Could not hold seats: ${result.reason}`);
    }
    return result.hold;
  }

  async function stateOf(
    holdId: string,
  ): Promise<{ hold: string; seats: string[]; orders: number }> {
    const [hold]: { status: string }[] = await dataSource.query(
      'SELECT status FROM holds WHERE id = $1',
      [holdId],
    );
    const seats: { status: string }[] = await dataSource.query(
      'SELECT s.status FROM seats s JOIN hold_seats hs ON hs."seatId" = s.id WHERE hs."holdId" = $1 ORDER BY s.status',
      [holdId],
    );
    const [{ count }]: { count: number }[] = await dataSource.query(
      'SELECT count(*)::int AS count FROM orders WHERE "holdId" = $1',
      [holdId],
    );
    return {
      hold: hold.status,
      seats: seats.map((seat) => seat.status),
      orders: count,
    };
  }

  it('expires an active hold and releases its seats', async () => {
    const hold = await createHold();

    await expect(expiry.expire(hold.id)).resolves.toBe(true);

    expect(await stateOf(hold.id)).toEqual({
      hold: 'expired',
      seats: ['available', 'available'],
      orders: 0,
    });
  });

  it('does nothing when the same expiry runs again', async () => {
    const hold = await createHold();
    await expiry.expire(hold.id);

    await expect(expiry.expire(hold.id)).resolves.toBe(false);

    expect(await stateOf(hold.id)).toEqual({
      hold: 'expired',
      seats: ['available', 'available'],
      orders: 0,
    });
  });

  it('leaves a purchased hold and its sold seats alone', async () => {
    const hold = await createHold();
    await orders.create(user.id, { holdId: hold.id }, randomUUID());

    await expect(expiry.expire(hold.id)).resolves.toBe(false);

    expect(await stateOf(hold.id)).toEqual({
      hold: 'converted',
      seats: ['sold', 'sold'],
      orders: 1,
    });
  });

  it(`lets either the purchase or the expiry win a race, never both (${RACE_ROUNDS} rounds)`, async () => {
    const outcomes = { purchased: 0, expired: 0 };

    for (let round = 0; round < RACE_ROUNDS; round++) {
      const hold = await createHold();
      const purchase = () =>
        orders.create(user.id, { holdId: hold.id }, randomUUID());
      const expire = () => expiry.expire(hold.id);
      await Promise.allSettled(
        round % 2 === 0 ? [purchase(), expire()] : [expire(), purchase()],
      );

      const state = await stateOf(hold.id);
      if (state.hold === 'converted') {
        expect(state).toEqual({
          hold: 'converted',
          seats: ['sold', 'sold'],
          orders: 1,
        });
        outcomes.purchased++;
      } else {
        expect(state).toEqual({
          hold: 'expired',
          seats: ['available', 'available'],
          orders: 0,
        });
        outcomes.expired++;
      }
    }
    console.log(`purchase vs expiry: ${JSON.stringify(outcomes)}`);
  });

  it('sweeps only active holds that are past their expiry', async () => {
    const overdue = [await createHold(-60_000), await createHold(-1_000)];
    const notDue = await createHold(60_000);
    const purchased = await createHold(60_000);
    await orders.create(user.id, { holdId: purchased.id }, randomUUID());
    await dataSource.query(
      `UPDATE holds SET "expiresAt" = now() - interval '1 minute' WHERE id = $1`,
      [purchased.id],
    );

    const swept = await new HoldsProcessor(expiry, {
      add: jest.fn(),
    } as unknown as Queue).process({
      name: SWEEP_EXPIRED_HOLDS,
      data: {},
    } as Job);

    expect(swept).toBe(2);
    for (const hold of overdue) {
      expect(await stateOf(hold.id)).toEqual({
        hold: 'expired',
        seats: ['available', 'available'],
        orders: 0,
      });
    }
    expect(await stateOf(notDue.id)).toEqual({
      hold: 'active',
      seats: ['held', 'held'],
      orders: 0,
    });
    expect(await stateOf(purchased.id)).toEqual({
      hold: 'converted',
      seats: ['sold', 'sold'],
      orders: 1,
    });
  });

  it('expires overdue holds in batches of the given size', async () => {
    await createHold(-3_000);
    await createHold(-2_000);
    await createHold(-1_000);

    await expect(expiry.expireOverdue(2)).resolves.toBe(2);
    await expect(expiry.expireOverdue(2)).resolves.toBe(1);
    await expect(expiry.expireOverdue(2)).resolves.toBe(0);

    const [{ held }]: { held: number }[] = await dataSource.query(
      `SELECT count(*)::int AS held FROM seats WHERE status = 'held'`,
    );
    expect(held).toBe(0);
  });

  it(`expires each hold once when the sweep races its own job (${RACE_ROUNDS} rounds)`, async () => {
    for (let round = 0; round < RACE_ROUNDS; round++) {
      await resetData(dataSource);
      [user] = await createUsers(dataSource, 1);
      const hold = await createHold(-1_000);

      const [single, swept] = await Promise.all([
        expiry.expire(hold.id),
        expiry.expireOverdue(10),
      ]);

      expect(Number(single) + swept).toBe(1);
      expect(await stateOf(hold.id)).toEqual({
        hold: 'expired',
        seats: ['available', 'available'],
        orders: 0,
      });
    }
  });
});
