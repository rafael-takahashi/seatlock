import { ConfirmationService } from './confirmation.service';
import {
  ConfirmationsRepository,
  PendingConfirmation,
} from './confirmations.repository';
import { Email, EmailSender, PermanentEmailError } from './email-sender';

describe('ConfirmationService', () => {
  const findPending = jest.fn<Promise<PendingConfirmation | null>, [string]>();
  const markSent = jest.fn<Promise<boolean>, [string]>();
  const markFailed = jest.fn<Promise<void>, [string, string]>();
  const repository = {
    findPending,
    markSent,
    markFailed,
  } as unknown as ConfirmationsRepository;
  const send = jest.fn<Promise<void>, [Email]>();
  const sender: EmailSender = { send };
  const service = new ConfirmationService(repository, sender);

  const pending = {
    orderId: 'order-1',
    email: 'ana@example.com',
    totalCents: 2500,
  };

  beforeEach(() => {
    findPending.mockReset().mockResolvedValue(pending);
    markSent.mockReset().mockResolvedValue(true);
    markFailed.mockReset().mockResolvedValue(undefined);
    send.mockReset().mockResolvedValue(undefined);
  });

  it('emails the buyer and marks the order as sent', async () => {
    await expect(service.send('order-1')).resolves.toBe('sent');

    expect(send.mock.calls[0][0]).toMatchObject({ to: 'ana@example.com' });
    expect(markSent.mock.calls).toEqual([['order-1']]);
  });

  it('skips orders that are already sent or dead', async () => {
    findPending.mockResolvedValue(null);

    await expect(service.send('order-1')).resolves.toBe('skipped');
    expect(send.mock.calls).toHaveLength(0);
    expect(markSent.mock.calls).toHaveLength(0);
  });

  it('marks the order as failed on a permanent error and rethrows', async () => {
    const error = new PermanentEmailError('mailbox does not exist');
    send.mockRejectedValue(error);

    await expect(service.send('order-1')).rejects.toBe(error);
    expect(markFailed.mock.calls).toEqual([
      ['order-1', 'mailbox does not exist'],
    ]);
    expect(markSent.mock.calls).toHaveLength(0);
  });

  it('leaves the order pending on a transient error and rethrows', async () => {
    const error = new Error('provider timeout');
    send.mockRejectedValue(error);

    await expect(service.send('order-1')).rejects.toBe(error);
    expect(markFailed.mock.calls).toHaveLength(0);
    expect(markSent.mock.calls).toHaveLength(0);
  });
});
