import { InjectQueue } from '@nestjs/bullmq';
import { Injectable, OnApplicationBootstrap } from '@nestjs/common';
import { Queue } from 'bullmq';
import { QUEUES } from '../queue/queues';
import { SWEEP_EXPIRED_HOLDS, SWEEP_EXPIRED_HOLDS_SCHEDULE } from './hold-jobs';

@Injectable()
export class HoldExpiryScheduler implements OnApplicationBootstrap {
  constructor(@InjectQueue(QUEUES.HOLDS) private readonly holds: Queue) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.holds.upsertJobScheduler(
      SWEEP_EXPIRED_HOLDS,
      { pattern: SWEEP_EXPIRED_HOLDS_SCHEDULE },
      { name: SWEEP_EXPIRED_HOLDS },
    );
  }
}
