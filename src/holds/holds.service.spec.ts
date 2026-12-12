import { ConflictException, NotFoundException } from '@nestjs/common';
import { Queue } from 'bullmq';
import { Hold } from './hold.entity';
import { EXPIRE_HOLD, ExpireHoldData } from './hold-jobs';
import { HoldsRepository } from './holds.repository';
import { HOLD_TTL_MS, HoldsService } from './holds.service';

describe('HoldsService', () => {
  let repository: jest.Mocked<HoldsRepository>;
  let add: jest.Mock;
  let service: HoldsService;

  const dto = { seatIds: ['seat-1', 'seat-2'] };
  const hold = {
    id: 'hold-1',
    expiresAt: new Date(Date.now() + HOLD_TTL_MS),
  } as Hold;

  beforeEach(() => {
    repository = { holdSeats: jest.fn() };
    add = jest.fn().mockResolvedValue(undefined);
    service = new HoldsService(repository, {
      add,
    } as unknown as Queue<ExpireHoldData>);
  });

  it('holds the seats for the user with a ttl', async () => {
    repository.holdSeats.mockResolvedValue({ ok: true, hold });
    const before = Date.now();

    await expect(service.create('ana', 'event-1', dto)).resolves.toBe(hold);

    const [input] = repository.holdSeats.mock.calls[0];
    expect(input).toMatchObject({
      userId: 'ana',
      eventId: 'event-1',
      seatIds: dto.seatIds,
    });
    expect(input.expiresAt.getTime()).toBeGreaterThanOrEqual(
      before + HOLD_TTL_MS,
    );
  });

  it('throws not found when seats do not belong to the event', async () => {
    repository.holdSeats.mockResolvedValue({
      ok: false,
      reason: 'seats_not_found',
    });

    await expect(service.create('ana', 'event-1', dto)).rejects.toThrow(
      NotFoundException,
    );
  });

  it('throws conflict when a seat is not available', async () => {
    repository.holdSeats.mockResolvedValue({
      ok: false,
      reason: 'seats_unavailable',
    });

    await expect(service.create('ana', 'event-1', dto)).rejects.toThrow(
      ConflictException,
    );
  });

  it('schedules the hold to expire when its ttl ends', async () => {
    repository.holdSeats.mockResolvedValue({ ok: true, hold });

    await service.create('ana', 'event-1', dto);

    const [name, data, options] = add.mock.calls[0] as [
      string,
      ExpireHoldData,
      { jobId: string; delay: number },
    ];
    expect(name).toBe(EXPIRE_HOLD);
    expect(data).toEqual({ holdId: 'hold-1' });
    expect(options.jobId).toBe('expire-hold-hold-1');
    expect(options.delay).toBeGreaterThan(HOLD_TTL_MS - 1000);
    expect(options.delay).toBeLessThanOrEqual(HOLD_TTL_MS);
  });

  it('still returns the hold when scheduling its expiry fails', async () => {
    repository.holdSeats.mockResolvedValue({ ok: true, hold });
    add.mockRejectedValue(new Error('redis down'));

    await expect(service.create('ana', 'event-1', dto)).resolves.toBe(hold);
  });

  it('does not schedule anything when the hold fails', async () => {
    repository.holdSeats.mockResolvedValue({
      ok: false,
      reason: 'seats_unavailable',
    });

    await expect(service.create('ana', 'event-1', dto)).rejects.toThrow(
      ConflictException,
    );
    expect(add.mock.calls).toHaveLength(0);
  });
});
