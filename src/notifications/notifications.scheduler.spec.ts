import { Queue } from 'bullmq';
import {
  SWEEP_UNSENT_CONFIRMATIONS,
  SWEEP_UNSENT_CONFIRMATIONS_SCHEDULE,
} from './confirmation-jobs';
import { NotificationsScheduler } from './notifications.scheduler';

describe('NotificationsScheduler', () => {
  it('upserts the unsent confirmation sweep on bootstrap', async () => {
    const upsertJobScheduler = jest.fn().mockResolvedValue(undefined);
    const scheduler = new NotificationsScheduler({
      upsertJobScheduler,
    } as unknown as Queue);

    await scheduler.onApplicationBootstrap();

    expect(upsertJobScheduler.mock.calls[0]).toEqual([
      SWEEP_UNSENT_CONFIRMATIONS,
      { pattern: SWEEP_UNSENT_CONFIRMATIONS_SCHEDULE },
      { name: SWEEP_UNSENT_CONFIRMATIONS },
    ]);
  });
});
