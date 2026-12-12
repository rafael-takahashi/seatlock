import { Queue } from 'bullmq';
import { SWEEP_EXPIRED_HOLDS, SWEEP_EXPIRED_HOLDS_SCHEDULE } from './hold-jobs';
import { HoldExpiryScheduler } from './hold-expiry.scheduler';

describe('HoldExpiryScheduler', () => {
  it('upserts the overdue hold sweep on bootstrap', async () => {
    const upsertJobScheduler = jest.fn().mockResolvedValue(undefined);
    const scheduler = new HoldExpiryScheduler({
      upsertJobScheduler,
    } as unknown as Queue);

    await scheduler.onApplicationBootstrap();

    expect(upsertJobScheduler.mock.calls[0]).toEqual([
      SWEEP_EXPIRED_HOLDS,
      { pattern: SWEEP_EXPIRED_HOLDS_SCHEDULE },
      { name: SWEEP_EXPIRED_HOLDS },
    ]);
  });
});
