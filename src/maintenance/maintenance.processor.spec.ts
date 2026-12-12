import { Job } from 'bullmq';
import { RefreshTokensRepository } from '../auth/refresh-tokens.repository';
import { CLEANUP_REFRESH_TOKENS } from './maintenance.jobs';
import { MaintenanceProcessor } from './maintenance.processor';

describe('MaintenanceProcessor', () => {
  const deleteExpired = jest.fn<Promise<number>, [Date]>();
  const processor = new MaintenanceProcessor({
    deleteExpired,
  } as unknown as RefreshTokensRepository);

  beforeEach(() => {
    deleteExpired.mockReset();
  });

  it('deletes refresh tokens that expired before now', async () => {
    deleteExpired.mockResolvedValue(3);
    const before = Date.now();

    await expect(
      processor.process({ name: CLEANUP_REFRESH_TOKENS } as Job),
    ).resolves.toBe(3);

    const [now] = deleteExpired.mock.calls[0];
    expect(now.getTime()).toBeGreaterThanOrEqual(before);
  });

  it('rejects unknown job names', async () => {
    await expect(
      processor.process({ name: 'something-else' } as Job),
    ).rejects.toThrow('Unknown maintenance job: something-else');
    expect(deleteExpired).not.toHaveBeenCalled();
  });
});
