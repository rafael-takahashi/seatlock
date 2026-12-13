import { Queue } from 'bullmq';
import {
  ConflictException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import { SeatStatus } from '../../src/events/seat.entity';
import { Hold } from '../../src/holds/hold.entity';
import { PessimisticHoldsRepository } from '../../src/holds/pessimistic-holds.repository';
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

const PARALLEL_PURCHASES = 20;

describe('Orders under concurrency', () => {
  let dataSource: DataSource;
  let orders: OrdersService;
  let user: User;
  let hold: Hold;

  beforeAll(async () => {
    dataSource = await connectWarm();
    orders = new OrdersService(new TypeOrmOrdersRepository(dataSource), {
      add: jest.fn(),
    } as unknown as Queue<SendConfirmationData>);
  });

  beforeEach(async () => {
    await resetData(dataSource);
    const { event, seats } = await createEventWithSeats(dataSource, 2);
    [user] = await createUsers(dataSource, 1);
    const result = await new PessimisticHoldsRepository(dataSource).holdSeats({
      userId: user.id,
      eventId: event.id,
      seatIds: seats.map((seat) => seat.id),
      expiresAt: new Date(Date.now() + 60_000),
    });
    if (!result.ok) {
      throw new Error(`Could not hold seats: ${result.reason}`);
    }
    hold = result.hold;
  });

  afterAll(async () => {
    await dataSource.destroy();
  });

  async function countOrders(): Promise<number> {
    const [{ count }]: { count: number }[] = await dataSource.query(
      'SELECT count(*)::int AS count FROM orders',
    );
    return count;
  }

  it(`returns one order to ${PARALLEL_PURCHASES} parallel retries with the same key`, async () => {
    const key = randomUUID();

    const results = await Promise.allSettled(
      Array.from({ length: PARALLEL_PURCHASES }, () =>
        orders.create(user.id, { holdId: hold.id }, key),
      ),
    );

    const orderIds = new Set(
      results.map((result) =>
        result.status === 'fulfilled' ? result.value.id : 'rejected',
      ),
    );
    console.log(`same key: distinct results=${[...orderIds].join(', ')}`);
    expect(orderIds.size).toBe(1);
    expect(orderIds.has('rejected')).toBe(false);
    expect(await countOrders()).toBe(1);
  });

  it(`lets 1 of ${PARALLEL_PURCHASES} purchases with different keys convert the hold`, async () => {
    const results = await Promise.allSettled(
      Array.from({ length: PARALLEL_PURCHASES }, () =>
        orders.create(user.id, { holdId: hold.id }, randomUUID()),
      ),
    );

    const fulfilled = results.filter((result) => result.status === 'fulfilled');
    const conflicts = results.filter(
      (result) =>
        result.status === 'rejected' &&
        result.reason instanceof ConflictException,
    );
    console.log(
      `different keys: fulfilled=${fulfilled.length} conflicts=${conflicts.length}`,
    );
    expect(fulfilled).toHaveLength(1);
    expect(conflicts).toHaveLength(PARALLEL_PURCHASES - 1);
    expect(await countOrders()).toBe(1);

    const statuses: { status: SeatStatus }[] = await dataSource.query(
      `SELECT s.status FROM seats s JOIN hold_seats hs ON hs."seatId" = s.id WHERE hs."holdId" = $1`,
      [hold.id],
    );
    expect(statuses.map((row) => row.status)).toEqual([
      SeatStatus.SOLD,
      SeatStatus.SOLD,
    ]);
  });

  it('rolls back a second hold bought with an already used key', async () => {
    const key = randomUUID();
    await orders.create(user.id, { holdId: hold.id }, key);
    const { event, seats } = await createEventWithSeats(dataSource, 1);
    const other = await new PessimisticHoldsRepository(dataSource).holdSeats({
      userId: user.id,
      eventId: event.id,
      seatIds: [seats[0].id],
      expiresAt: new Date(Date.now() + 60_000),
    });
    if (!other.ok) {
      throw new Error(`Could not hold seats: ${other.reason}`);
    }

    await expect(
      orders.create(user.id, { holdId: other.hold.id }, key),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);

    const [state]: { hold: string; seat: string }[] = await dataSource.query(
      'SELECT h.status AS hold, s.status AS seat FROM holds h, seats s WHERE h.id = $1 AND s.id = $2',
      [other.hold.id, seats[0].id],
    );
    expect(state).toEqual({ hold: 'active', seat: 'held' });
    expect(await countOrders()).toBe(1);
  });
});
