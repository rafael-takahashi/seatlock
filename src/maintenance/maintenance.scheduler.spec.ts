import { Queue } from 'bullmq';
import {
  CLEANUP_REFRESH_TOKENS,
  CLEANUP_REFRESH_TOKENS_SCHEDULE,
} from './maintenance.jobs';
import { MaintenanceScheduler } from './maintenance.scheduler';

describe('MaintenanceScheduler', () => {
  it('upserts the hourly refresh token cleanup on bootstrap', async () => {
    const upsertJobScheduler = jest.fn().mockResolvedValue(undefined);
    const scheduler = new MaintenanceScheduler({
      upsertJobScheduler,
    } as unknown as Queue);

    await scheduler.onApplicationBootstrap();

    expect(upsertJobScheduler.mock.calls[0]).toEqual([
      CLEANUP_REFRESH_TOKENS,
      { pattern: CLEANUP_REFRESH_TOKENS_SCHEDULE },
      { name: CLEANUP_REFRESH_TOKENS },
    ]);
  });
});
