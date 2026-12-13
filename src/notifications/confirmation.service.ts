import { Injectable } from '@nestjs/common';
import { ConfirmationsRepository } from './confirmations.repository';
import { EmailSender, PermanentEmailError } from './email-sender';

export type ConfirmationOutcome = 'sent' | 'skipped';

@Injectable()
export class ConfirmationService {
  constructor(
    private readonly confirmations: ConfirmationsRepository,
    private readonly email: EmailSender,
  ) {}

  async send(orderId: string): Promise<ConfirmationOutcome> {
    const pending = await this.confirmations.findPending(orderId);
    if (!pending) {
      return 'skipped';
    }
    try {
      await this.email.send({
        to: pending.email,
        subject: `Your seatlock order ${pending.orderId} is confirmed`,
        body: `Total: ${(pending.totalCents / 100).toFixed(2)}`,
      });
    } catch (error) {
      if (error instanceof PermanentEmailError) {
        await this.confirmations.markFailed(orderId, error.message);
      }
      throw error;
    }
    await this.confirmations.markSent(orderId);
    return 'sent';
  }
}
