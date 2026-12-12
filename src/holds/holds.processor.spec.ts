import { Job } from 'bullmq';
import { HoldExpiryRepository } from './hold-expiry.repository';
import {
  EXPIRE_HOLD,
  SWEEP_BATCH_SIZE,
  SWEEP_EXPIRED_HOLDS,
} from './hold-jobs';
import { HoldsProcessor } from './holds.processor';

describe('HoldsProcessor', () => {
  const findOverdueIds = jest.fn<Promise<string[]>, [number]>();
  const expire = jest.fn<Promise<boolean>, [string]>();
  const repository: HoldExpiryRepository = { findOverdueIds, expire };
  const processor = new HoldsProcessor(repository);

  const job = (name: string, data: object = {}) => ({ name, data }) as Job;

  beforeEach(() => {
    findOverdueIds.mockReset();
    expire.mockReset();
  });

  it.each([true, false])(
    'expires one hold and returns whether it was still active (%p)',
    async (expired) => {
      expire.mockResolvedValue(expired);

      await expect(
        processor.process(job(EXPIRE_HOLD, { holdId: 'hold-1' })),
      ).resolves.toBe(expired);
      expect(expire.mock.calls).toEqual([['hold-1']]);
    },
  );

  it('sweeps overdue holds in batches until a batch comes back short', async () => {
    const fullBatch = Array.from(
      { length: SWEEP_BATCH_SIZE },
      (_, i) => `hold-${i}`,
    );
    findOverdueIds
      .mockResolvedValueOnce(fullBatch)
      .mockResolvedValueOnce(['hold-last']);
    expire.mockResolvedValue(true);
    expire.mockResolvedValueOnce(false);

    await expect(processor.process(job(SWEEP_EXPIRED_HOLDS))).resolves.toBe(
      SWEEP_BATCH_SIZE,
    );
    expect(findOverdueIds.mock.calls).toEqual([
      [SWEEP_BATCH_SIZE],
      [SWEEP_BATCH_SIZE],
    ]);
    expect(expire.mock.calls).toHaveLength(SWEEP_BATCH_SIZE + 1);
  });

  it('rejects unknown job names', async () => {
    await expect(processor.process(job('something-else'))).rejects.toThrow(
      'Unknown holds job: something-else',
    );
    expect(expire.mock.calls).toHaveLength(0);
  });
});
