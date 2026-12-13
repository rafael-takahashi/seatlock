import {
  InjectQueue,
  OnWorkerEvent,
  Processor,
  WorkerHost,
} from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job, Queue } from 'bullmq';
import { logFailedAttempt } from '../queue/log-failed-attempt';
import { QUEUES } from '../queue/queues';
import { HoldExpiryRepository } from './hold-expiry.repository';
import {
  EXPIRE_HOLD,
  ExpireHoldData,
  SWEEP_BATCH_SIZE,
  SWEEP_EXPIRED_HOLDS,
} from './hold-jobs';

@Processor(QUEUES.HOLDS)
export class HoldsProcessor extends WorkerHost {
  private readonly logger = new Logger(HoldsProcessor.name);

  constructor(
    private readonly expiry: HoldExpiryRepository,
    @InjectQueue(QUEUES.HOLDS) private readonly holdsQueue: Queue,
  ) {
    super();
  }

  async process(job: Job): Promise<boolean | number> {
    switch (job.name) {
      case EXPIRE_HOLD:
        return this.expireHold((job.data as ExpireHoldData).holdId);
      case SWEEP_EXPIRED_HOLDS:
        return this.sweepOverdueHolds();
      default:
        throw new Error(`Unknown holds job: ${job.name}`);
    }
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job | undefined, error: Error): void {
    logFailedAttempt(this.logger, job, error);
  }

  private async expireHold(holdId: string): Promise<boolean> {
    const expired = await this.expiry.expire(holdId);
    this.logger.log(
      expired
        ? `Expired hold ${holdId} and released its seats`
        : `Hold ${holdId} was no longer active, nothing to expire`,
    );
    return expired;
  }

  private async sweepOverdueHolds(): Promise<number> {
    const expired = await this.expiry.expireOverdue(SWEEP_BATCH_SIZE);
    this.logger.log(`Sweep expired ${expired} overdue holds`);
    if (expired === SWEEP_BATCH_SIZE) {
      await this.holdsQueue.add(SWEEP_EXPIRED_HOLDS, {});
    }
    return expired;
  }
}
