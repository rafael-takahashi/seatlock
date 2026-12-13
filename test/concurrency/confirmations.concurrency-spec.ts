import { randomUUID } from 'node:crypto';
import { Job, Queue } from 'bullmq';
import { DataSource } from 'typeorm';
import { PessimisticHoldsRepository } from '../../src/holds/pessimistic-holds.repository';
import {
  MAX_SWEEP_ATTEMPTS,
  SWEEP_UNSENT_CONFIRMATIONS,
} from '../../src/notifications/confirmation-jobs';
import { ConfirmationService } from '../../src/notifications/confirmation.service';
import {
  Email,
  EmailSender,
  PermanentEmailError,
} from '../../src/notifications/email-sender';
import { NotificationsProcessor } from '../../src/notifications/notifications.processor';
import { TypeOrmConfirmationsRepository } from '../../src/notifications/typeorm-confirmations.repository';
import { Order } from '../../src/orders/order.entity';
import { TypeOrmOrdersRepository } from '../../src/orders/typeorm-orders.repository';
import { User } from '../../src/users/user.entity';
import {
  connectWarm,
  createEventWithSeats,
  createUsers,
  resetData,
} from './fixtures';

interface ConfirmationState {
  sent: boolean;
  failed: boolean;
  attempts: number;
  error: string | null;
}

class FakeEmailSender extends EmailSender {
  readonly delivered: string[] = [];
  readonly failures = new Map<string, Error>();

  send(email: Email): Promise<void> {
    const failure = this.failures.get(email.to);
    if (failure) {
      return Promise.reject(failure);
    }
    this.delivered.push(email.to);
    return Promise.resolve();
  }
}

describe('Order confirmations', () => {
  let dataSource: DataSource;
  let repository: TypeOrmConfirmationsRepository;
  let sender: FakeEmailSender;
  let processor: NotificationsProcessor;
  let user: User;

  beforeAll(async () => {
    dataSource = await connectWarm();
    repository = new TypeOrmConfirmationsRepository(dataSource);
  });

  beforeEach(async () => {
    await resetData(dataSource);
    [user] = await createUsers(dataSource, 1);
    sender = new FakeEmailSender();
    processor = new NotificationsProcessor(
      new ConfirmationService(repository, sender),
      repository,
      { add: jest.fn() } as unknown as Queue,
    );
  });

  afterAll(async () => {
    await dataSource.destroy();
  });

  async function createOrder(buyer = user, ageMinutes = 10): Promise<Order> {
    const { event, seats } = await createEventWithSeats(dataSource, 1);
    const hold = await new PessimisticHoldsRepository(dataSource).holdSeats({
      userId: buyer.id,
      eventId: event.id,
      seatIds: seats.map((seat) => seat.id),
      expiresAt: new Date(Date.now() + 60_000),
    });
    if (!hold.ok) {
      throw new Error(`Could not hold seats: ${hold.reason}`);
    }
    const result = await new TypeOrmOrdersRepository(dataSource).createFromHold(
      { userId: buyer.id, holdId: hold.hold.id, idempotencyKey: randomUUID() },
    );
    if (!result.ok) {
      throw new Error(`Could not create order: ${result.reason}`);
    }
    await dataSource.query(
      `UPDATE orders SET "createdAt" = now() - make_interval(mins => $2) WHERE id = $1`,
      [result.order.id, ageMinutes],
    );
    return result.order;
  }

  async function stateOf(orderId: string): Promise<ConfirmationState> {
    const [row]: ConfirmationState[] = await dataSource.query(
      `SELECT "confirmationSentAt" IS NOT NULL AS sent,
              "confirmationFailedAt" IS NOT NULL AS failed,
              "confirmationAttempts" AS attempts,
              "confirmationError" AS error
       FROM orders WHERE id = $1`,
      [orderId],
    );
    return row;
  }

  const sweep = () =>
    processor.process({ name: SWEEP_UNSENT_CONFIRMATIONS, data: {} } as Job);

  it('keeps the confirmation columns out of the order the api returns', async () => {
    const order = await createOrder();
    const found = await new TypeOrmOrdersRepository(dataSource).findByIdForUser(
      order.id,
      user.id,
    );

    for (const returned of [order, found]) {
      const json = Object.keys(JSON.parse(JSON.stringify(returned)) as object);
      expect(json.filter((key) => key.startsWith('confirmation'))).toEqual([]);
    }
  });

  it('sends once and skips every later attempt', async () => {
    const order = await createOrder();
    const confirmation = new ConfirmationService(repository, sender);

    await expect(confirmation.send(order.id)).resolves.toBe('sent');
    await expect(confirmation.send(order.id)).resolves.toBe('skipped');

    expect(sender.delivered).toEqual([user.email]);
    expect(await stateOf(order.id)).toMatchObject({
      sent: true,
      failed: false,
    });
  });

  it('sweeps only confirmed orders that are unsent, alive and older than five minutes', async () => {
    const due = await createOrder();
    const fresh = await createOrder(user, 1);
    const sent = await createOrder();
    const dead = await createOrder();
    await repository.markSent(sent.id);
    await repository.markFailed(dead.id, 'bounced');

    await expect(sweep()).resolves.toBe(1);

    expect(sender.delivered).toEqual([user.email]);
    expect(await stateOf(due.id)).toMatchObject({ sent: true });
    expect(await stateOf(fresh.id)).toMatchObject({ sent: false });
    expect(await stateOf(dead.id)).toMatchObject({ sent: false, failed: true });
  });

  it('marks an order dead with the reason on a permanent error and never retries it', async () => {
    const order = await createOrder();
    sender.failures.set(
      user.email,
      new PermanentEmailError('mailbox does not exist'),
    );

    await sweep();
    await sweep();

    expect(await stateOf(order.id)).toEqual({
      sent: false,
      failed: true,
      attempts: 0,
      error: 'mailbox does not exist',
    });
  });

  it('gives up after the last transient sweep attempt', async () => {
    const order = await createOrder();
    sender.failures.set(user.email, new Error('provider timeout'));

    for (let attempt = 1; attempt < MAX_SWEEP_ATTEMPTS; attempt++) {
      await sweep();
      expect(await stateOf(order.id)).toMatchObject({
        failed: false,
        attempts: attempt,
      });
    }
    await sweep();
    await sweep();

    expect(await stateOf(order.id)).toEqual({
      sent: false,
      failed: true,
      attempts: MAX_SWEEP_ATTEMPTS,
      error: 'provider timeout',
    });
  });

  it('one failing order does not stop the rest of the batch', async () => {
    const [other] = await createUsers(dataSource, 1);
    const failing = await createOrder(user, 20);
    const healthy = await createOrder(other, 10);
    sender.failures.set(user.email, new Error('provider timeout'));

    await expect(sweep()).resolves.toBe(1);

    expect(await stateOf(failing.id)).toMatchObject({
      sent: false,
      attempts: 1,
    });
    expect(await stateOf(healthy.id)).toMatchObject({ sent: true });
  });
});
