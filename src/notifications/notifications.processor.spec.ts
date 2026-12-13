import { Job, Queue, UnrecoverableError } from 'bullmq';
import {
  CONFIRMATION_SWEEP_BATCH_SIZE,
  MAX_SWEEP_ATTEMPTS,
  SEND_CONFIRMATION,
  SWEEP_UNSENT_CONFIRMATIONS,
} from './confirmation-jobs';
import {
  ConfirmationOutcome,
  ConfirmationService,
} from './confirmation.service';
import { ConfirmationsRepository } from './confirmations.repository';
import { PermanentEmailError } from './email-sender';
import { NotificationsProcessor } from './notifications.processor';

describe('NotificationsProcessor', () => {
  const send = jest.fn<Promise<ConfirmationOutcome>, [string]>();
  const findUnsent = jest.fn<Promise<string[]>, [number, Date]>();
  const recordFailedAttempt = jest.fn<
    Promise<boolean>,
    [string, string, number]
  >();
  const add = jest.fn();
  const processor = new NotificationsProcessor(
    { send } as unknown as ConfirmationService,
    { findUnsent, recordFailedAttempt } as unknown as ConfirmationsRepository,
    { add } as unknown as Queue,
  );

  const job = (name: string, data: object = {}) => ({ name, data }) as Job;
  const ids = (count: number) =>
    Array.from({ length: count }, (_, i) => `order-${i}`);

  beforeEach(() => {
    send.mockReset().mockResolvedValue('sent');
    findUnsent.mockReset();
    recordFailedAttempt.mockReset().mockResolvedValue(false);
    add.mockReset();
  });

  it('sends the confirmation of one order', async () => {
    await expect(
      processor.process(job(SEND_CONFIRMATION, { orderId: 'order-1' })),
    ).resolves.toBe('sent');
    expect(send.mock.calls).toEqual([['order-1']]);
  });

  it('turns a permanent error into an unrecoverable one so BullMQ stops retrying', async () => {
    send.mockRejectedValue(new PermanentEmailError('bounced'));

    await expect(
      processor.process(job(SEND_CONFIRMATION, { orderId: 'order-1' })),
    ).rejects.toBeInstanceOf(UnrecoverableError);
  });

  it('rethrows a transient error so BullMQ retries', async () => {
    const error = new Error('timeout');
    send.mockRejectedValue(error);

    await expect(
      processor.process(job(SEND_CONFIRMATION, { orderId: 'order-1' })),
    ).rejects.toBe(error);
  });

  it('sweeps a full batch and chains another sweep when nothing failed', async () => {
    findUnsent.mockResolvedValue(ids(CONFIRMATION_SWEEP_BATCH_SIZE));

    await expect(
      processor.process(job(SWEEP_UNSENT_CONFIRMATIONS)),
    ).resolves.toBe(CONFIRMATION_SWEEP_BATCH_SIZE);
    expect(findUnsent.mock.calls[0][0]).toBe(CONFIRMATION_SWEEP_BATCH_SIZE);
    expect(add.mock.calls).toEqual([[SWEEP_UNSENT_CONFIRMATIONS, {}]]);
  });

  it('does not chain when a batch comes back short', async () => {
    findUnsent.mockResolvedValue(ids(3));

    await processor.process(job(SWEEP_UNSENT_CONFIRMATIONS));

    expect(add.mock.calls).toHaveLength(0);
  });

  it('keeps going after a failed order and does not chain', async () => {
    findUnsent.mockResolvedValue(ids(CONFIRMATION_SWEEP_BATCH_SIZE));
    send.mockRejectedValueOnce(new Error('timeout'));

    await expect(
      processor.process(job(SWEEP_UNSENT_CONFIRMATIONS)),
    ).resolves.toBe(CONFIRMATION_SWEEP_BATCH_SIZE - 1);
    expect(send.mock.calls).toHaveLength(CONFIRMATION_SWEEP_BATCH_SIZE);
    expect(add.mock.calls).toHaveLength(0);
  });

  it('counts a transient sweep failure against the order', async () => {
    findUnsent.mockResolvedValue(['order-1']);
    send.mockRejectedValue(new Error('timeout'));

    await processor.process(job(SWEEP_UNSENT_CONFIRMATIONS));

    expect(recordFailedAttempt.mock.calls).toEqual([
      ['order-1', 'timeout', MAX_SWEEP_ATTEMPTS],
    ]);
  });

  it('does not count a permanent sweep failure, the order is already dead', async () => {
    findUnsent.mockResolvedValue(['order-1']);
    send.mockRejectedValue(new PermanentEmailError('bounced'));

    await processor.process(job(SWEEP_UNSENT_CONFIRMATIONS));

    expect(recordFailedAttempt.mock.calls).toHaveLength(0);
  });

  it('rejects unknown job names', async () => {
    await expect(processor.process(job('something-else'))).rejects.toThrow(
      'Unknown notifications job: something-else',
    );
  });
});
