import { DataSource, QueryFailedError } from 'typeorm';
import { Hold } from './hold.entity';
import { NewHold } from './holds.repository';
import {
  MAX_HOLD_ATTEMPTS,
  OptimisticHoldsRepository,
} from './optimistic-holds.repository';

function queryFailed(code: string): QueryFailedError {
  return new QueryFailedError(
    'UPDATE',
    [],
    Object.assign(new Error('query failed'), { code }),
  );
}

describe('OptimisticHoldsRepository', () => {
  const hold: NewHold = {
    userId: 'ana',
    eventId: 'event-1',
    seatIds: ['seat-1'],
    expiresAt: new Date(),
  };
  const saved = { id: 'hold-1' } as Hold;
  const deadlock = queryFailed('40P01');

  let transaction: jest.Mock;
  let repository: OptimisticHoldsRepository;

  beforeEach(() => {
    transaction = jest.fn();
    repository = new OptimisticHoldsRepository({
      transaction,
    } as unknown as DataSource);
  });

  it('retries after a deadlock', async () => {
    transaction
      .mockRejectedValueOnce(deadlock)
      .mockResolvedValueOnce({ ok: true, hold: saved });

    await expect(repository.holdSeats(hold)).resolves.toEqual({
      ok: true,
      hold: saved,
    });
    expect(transaction).toHaveBeenCalledTimes(2);
  });

  it('gives up as unavailable after repeated deadlocks', async () => {
    transaction.mockRejectedValue(deadlock);

    await expect(repository.holdSeats(hold)).resolves.toEqual({
      ok: false,
      reason: 'seats_unavailable',
    });
    expect(transaction).toHaveBeenCalledTimes(MAX_HOLD_ATTEMPTS);
  });

  it('rethrows other database errors without retrying', async () => {
    const failure = queryFailed('23503');
    transaction.mockRejectedValue(failure);

    await expect(repository.holdSeats(hold)).rejects.toBe(failure);
    expect(transaction).toHaveBeenCalledTimes(1);
  });
});
