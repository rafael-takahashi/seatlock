import {
  InjectQueue,
  OnWorkerEvent,
  Processor,
  WorkerHost,
} from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job, Queue, UnrecoverableError } from 'bullmq';
import { logFailedAttempt } from '../queue/log-failed-attempt';
import { QUEUES } from '../queue/queues';
import {
  CONFIRMATION_SWEEP_BATCH_SIZE,
  CONFIRMATION_SWEEP_MIN_AGE_MS,
  MAX_SWEEP_ATTEMPTS,
  SEND_CONFIRMATION,
  SendConfirmationData,
  SWEEP_UNSENT_CONFIRMATIONS,
} from './confirmation-jobs';
import {
  ConfirmationOutcome,
  ConfirmationService,
} from './confirmation.service';
import { ConfirmationsRepository } from './confirmations.repository';
import { PermanentEmailError } from './email-sender';

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

@Processor(QUEUES.NOTIFICATIONS)
export class NotificationsProcessor extends WorkerHost {
  private readonly logger = new Logger(NotificationsProcessor.name);

  constructor(
    private readonly confirmation: ConfirmationService,
    private readonly confirmations: ConfirmationsRepository,
    @InjectQueue(QUEUES.NOTIFICATIONS) private readonly notifications: Queue,
  ) {
    super();
  }

  async process(job: Job): Promise<ConfirmationOutcome | number> {
    switch (job.name) {
      case SEND_CONFIRMATION:
        return this.sendConfirmation(
          (job.data as SendConfirmationData).orderId,
        );
      case SWEEP_UNSENT_CONFIRMATIONS:
        return this.sweepUnsentConfirmations();
      default:
        throw new Error(`Unknown notifications job: ${job.name}`);
    }
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job | undefined, error: Error): void {
    logFailedAttempt(this.logger, job, error);
  }

  private async sendConfirmation(
    orderId: string,
  ): Promise<ConfirmationOutcome> {
    try {
      const outcome = await this.confirmation.send(orderId);
      this.logger.log(
        outcome === 'sent'
          ? `Sent confirmation for order ${orderId}`
          : `Confirmation for order ${orderId} was not pending, skipped`,
      );
      return outcome;
    } catch (error) {
      if (error instanceof PermanentEmailError) {
        throw new UnrecoverableError(error.message);
      }
      throw error;
    }
  }

  private async sweepUnsentConfirmations(): Promise<number> {
    const orderIds = await this.confirmations.findUnsent(
      CONFIRMATION_SWEEP_BATCH_SIZE,
      new Date(Date.now() - CONFIRMATION_SWEEP_MIN_AGE_MS),
    );
    let sent = 0;
    let failed = 0;
    for (const orderId of orderIds) {
      try {
        if ((await this.confirmation.send(orderId)) === 'sent') {
          sent++;
        }
      } catch (error) {
        failed++;
        await this.recordSweepFailure(orderId, error);
      }
    }
    this.logger.log(
      `Sweep sent ${sent} unsent confirmations, ${failed} failed`,
    );
    if (orderIds.length === CONFIRMATION_SWEEP_BATCH_SIZE && failed === 0) {
      await this.notifications.add(SWEEP_UNSENT_CONFIRMATIONS, {});
    }
    return sent;
  }

  private async recordSweepFailure(
    orderId: string,
    error: unknown,
  ): Promise<void> {
    const message = messageOf(error);
    if (error instanceof PermanentEmailError) {
      this.logger.error(
        `Confirmation for order ${orderId} failed permanently: ${message}`,
      );
      return;
    }
    const dead = await this.confirmations.recordFailedAttempt(
      orderId,
      message,
      MAX_SWEEP_ATTEMPTS,
    );
    this.logger.error(
      dead
        ? `Confirmation for order ${orderId} gave up after ${MAX_SWEEP_ATTEMPTS} sweep attempts: ${message}`
        : `Confirmation for order ${orderId} failed in sweep, will retry: ${message}`,
    );
  }
}
