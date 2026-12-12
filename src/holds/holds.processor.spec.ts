import { Job } from 'bullmq';
import { HoldExpiryRepository } from './hold-expiry.repository';
import { EXPIRE_HOLD, ExpireHoldData } from './hold-jobs';
import { HoldsProcessor } from './holds.processor';

describe('HoldsProcessor', () => {
  const expire = jest.fn<Promise<boolean>, [string]>();
  const repository: HoldExpiryRepository = { expire };
  const processor = new HoldsProcessor(repository);

  const job = (name: string) =>
    ({ name, data: { holdId: 'hold-1' } }) as Job<ExpireHoldData>;

  beforeEach(() => {
    expire.mockReset();
  });

  it.each([true, false])(
    'expires the hold and returns whether it was still active (%p)',
    async (expired) => {
      expire.mockResolvedValue(expired);

      await expect(processor.process(job(EXPIRE_HOLD))).resolves.toBe(expired);
      expect(expire.mock.calls[0]).toEqual(['hold-1']);
    },
  );

  it('rejects unknown job names', async () => {
    await expect(processor.process(job('something-else'))).rejects.toThrow(
      'Unknown holds job: something-else',
    );
    expect(expire.mock.calls).toHaveLength(0);
  });
});
