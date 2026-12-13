import { OnWorkerEvent, Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { RefreshTokensRepository } from '../auth/refresh-tokens.repository';
import { logFailedAttempt } from '../queue/log-failed-attempt';
import { QUEUES } from '../queue/queues';
import { CLEANUP_REFRESH_TOKENS } from './maintenance.jobs';

@Processor(QUEUES.MAINTENANCE)
export class MaintenanceProcessor extends WorkerHost {
  private readonly logger = new Logger(MaintenanceProcessor.name);

  constructor(private readonly refreshTokens: RefreshTokensRepository) {
    super();
  }

  async process(job: Job): Promise<number> {
    if (job.name !== CLEANUP_REFRESH_TOKENS) {
      throw new Error(`Unknown maintenance job: ${job.name}`);
    }
    const deleted = await this.refreshTokens.deleteExpired(new Date());
    this.logger.log(`Deleted ${deleted} expired refresh tokens`);
    return deleted;
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job | undefined, error: Error): void {
    logFailedAttempt(this.logger, job, error);
  }
}
