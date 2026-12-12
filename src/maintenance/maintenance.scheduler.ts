import { InjectQueue } from '@nestjs/bullmq';
import { Injectable, OnApplicationBootstrap } from '@nestjs/common';
import { Queue } from 'bullmq';
import { QUEUES } from '../queue/queues';
import {
  CLEANUP_REFRESH_TOKENS,
  CLEANUP_REFRESH_TOKENS_SCHEDULE,
} from './maintenance.jobs';

@Injectable()
export class MaintenanceScheduler implements OnApplicationBootstrap {
  constructor(
    @InjectQueue(QUEUES.MAINTENANCE) private readonly maintenance: Queue,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.maintenance.upsertJobScheduler(
      CLEANUP_REFRESH_TOKENS,
      { pattern: CLEANUP_REFRESH_TOKENS_SCHEDULE },
      { name: CLEANUP_REFRESH_TOKENS },
    );
  }
}
