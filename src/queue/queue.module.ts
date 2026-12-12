import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { redisConfig } from '../config/redis.config';
import {
  COMPLETED_JOB_RETENTION,
  FAILED_JOB_RETENTION,
  QUEUES,
} from './queues';

@Module({
  imports: [
    BullModule.forRootAsync({
      useFactory: () => ({
        connection: redisConfig(),
        defaultJobOptions: {
          removeOnComplete: COMPLETED_JOB_RETENTION,
          removeOnFail: FAILED_JOB_RETENTION,
        },
      }),
    }),
    BullModule.registerQueue(
      ...Object.values(QUEUES).map((name) => ({ name })),
    ),
  ],
  exports: [BullModule],
})
export class QueueModule {}
