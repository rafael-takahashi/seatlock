import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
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

  constructor(private readonly expiry: HoldExpiryRepository) {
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
    let expired = 0;
    for (;;) {
      const holdIds = await this.expiry.findOverdueIds(SWEEP_BATCH_SIZE);
      for (const holdId of holdIds) {
        if (await this.expiry.expire(holdId)) {
          expired++;
        }
      }
      if (holdIds.length < SWEEP_BATCH_SIZE) {
        break;
      }
    }
    this.logger.log(`Sweep expired ${expired} overdue holds`);
    return expired;
  }
}
