export const QUEUES = {
  MAINTENANCE: 'maintenance',
  HOLDS: 'holds',
  NOTIFICATIONS: 'notifications',
} as const;

const HOUR_SECONDS = 60 * 60;

export const COMPLETED_JOB_RETENTION = { age: 24 * HOUR_SECONDS, count: 1000 };
export const FAILED_JOB_RETENTION = { age: 7 * 24 * HOUR_SECONDS };

export const JOB_ATTEMPTS = 5;
export const JOB_BACKOFF = { type: 'exponential', delay: 1000 } as const;
