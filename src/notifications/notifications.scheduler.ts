import { InjectQueue } from '@nestjs/bullmq';
import { Injectable, OnApplicationBootstrap } from '@nestjs/common';
import { Queue } from 'bullmq';
import { QUEUES } from '../queue/queues';
import {
  SWEEP_UNSENT_CONFIRMATIONS,
  SWEEP_UNSENT_CONFIRMATIONS_SCHEDULE,
} from './confirmation-jobs';

@Injectable()
export class NotificationsScheduler implements OnApplicationBootstrap {
  constructor(
    @InjectQueue(QUEUES.NOTIFICATIONS) private readonly notifications: Queue,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.notifications.upsertJobScheduler(
      SWEEP_UNSENT_CONFIRMATIONS,
      { pattern: SWEEP_UNSENT_CONFIRMATIONS_SCHEDULE },
      { name: SWEEP_UNSENT_CONFIRMATIONS },
    );
  }
}
