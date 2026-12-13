import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';

export function logFailedAttempt(
  logger: Logger,
  job: Job | undefined,
  error: Error,
): void {
  if (!job) {
    logger.error(`Job failed: ${error.message}`);
    return;
  }
  logger.error(
    `Job ${job.name} (${job.id}) failed attempt ${job.attemptsMade}/${job.opts.attempts ?? 1}: ${error.message}`,
  );
}
