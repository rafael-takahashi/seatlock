import { Job, Queue } from 'bullmq';
import { HoldExpiryRepository } from './hold-expiry.repository';
import {
  EXPIRE_HOLD,
  SWEEP_BATCH_SIZE,
  SWEEP_EXPIRED_HOLDS,
} from './hold-jobs';
import { HoldsProcessor } from './holds.processor';

describe('HoldsProcessor', () => {
  const expire = jest.fn<Promise<boolean>, [string]>();
  const expireOverdue = jest.fn<Promise<number>, [number]>();
  const add = jest.fn();
  const repository: HoldExpiryRepository = { expire, expireOverdue };
  const processor = new HoldsProcessor(repository, {
    add,
  } as unknown as Queue);

  const job = (name: string, data: object = {}) => ({ name, data }) as Job;

  beforeEach(() => {
    expire.mockReset();
    expireOverdue.mockReset();
    add.mockReset();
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

  it('sweeps one batch and chains another sweep when the batch was full', async () => {
    expireOverdue.mockResolvedValue(SWEEP_BATCH_SIZE);

    await expect(processor.process(job(SWEEP_EXPIRED_HOLDS))).resolves.toBe(
      SWEEP_BATCH_SIZE,
    );
    expect(expireOverdue.mock.calls).toEqual([[SWEEP_BATCH_SIZE]]);
    expect(add.mock.calls).toEqual([[SWEEP_EXPIRED_HOLDS, {}]]);
  });

  it('stops chaining when a batch comes back short', async () => {
    expireOverdue.mockResolvedValue(3);

    await expect(processor.process(job(SWEEP_EXPIRED_HOLDS))).resolves.toBe(3);
    expect(add.mock.calls).toHaveLength(0);
  });

  it('rejects unknown job names', async () => {
    await expect(processor.process(job('something-else'))).rejects.toThrow(
      'Unknown holds job: something-else',
    );
    expect(expire.mock.calls).toHaveLength(0);
  });
});
