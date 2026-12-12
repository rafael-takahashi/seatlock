import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { QUEUES } from '../queue/queues';
import { HoldExpiryRepository } from './hold-expiry.repository';
import { EXPIRE_HOLD, ExpireHoldData } from './hold-jobs';

@Processor(QUEUES.HOLDS)
export class HoldsProcessor extends WorkerHost {
  private readonly logger = new Logger(HoldsProcessor.name);

  constructor(private readonly expiry: HoldExpiryRepository) {
    super();
  }

  async process(job: Job<ExpireHoldData>): Promise<boolean> {
    if (job.name !== EXPIRE_HOLD) {
      throw new Error(`Unknown holds job: ${job.name}`);
    }
    const { holdId } = job.data;
    const expired = await this.expiry.expire(holdId);
    this.logger.log(
      expired
        ? `Expired hold ${holdId} and released its seats`
        : `Hold ${holdId} was no longer active, nothing to expire`,
    );
    return expired;
  }
}
