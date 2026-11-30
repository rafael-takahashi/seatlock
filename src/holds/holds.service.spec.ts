import { ConflictException, NotFoundException } from '@nestjs/common';
import { Hold } from './hold.entity';
import { HoldsRepository } from './holds.repository';
import { HOLD_TTL_MS, HoldsService } from './holds.service';

describe('HoldsService', () => {
  let repository: jest.Mocked<HoldsRepository>;
  let service: HoldsService;

  const dto = { seatIds: ['seat-1', 'seat-2'] };
  const hold = { id: 'hold-1' } as Hold;

  beforeEach(() => {
    repository = { holdSeats: jest.fn() };
    service = new HoldsService(repository);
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
});
