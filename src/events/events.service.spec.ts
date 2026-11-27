import { NotFoundException } from '@nestjs/common';
import { decodeCursor, encodeCursor } from '../common/pagination/pagination';
import { CreateEventDto } from './dto/create-event.dto';
import { Event } from './event.entity';
import { EventsRepository } from './events.repository';
import { EventsService } from './events.service';
import { Seat } from './seat.entity';

describe('EventsService', () => {
  let repository: jest.Mocked<EventsRepository>;
  let service: EventsService;

  const event = { id: 'event-1', name: 'Jazz Night' } as Event;

  beforeEach(() => {
    repository = {
      findPage: jest.fn(),
      findById: jest.fn(),
      findSeatsByEventId: jest.fn(),
      createWithSeats: jest.fn(),
    };
    service = new EventsService(repository);
  });

  describe('findAll', () => {
    const at = (day: number) => new Date(Date.UTC(2027, 0, day));
    const events = [1, 2, 3].map(
      (day) =>
        ({
          id: `0b6f4c0e-3c1a-4a52-9a37-2f5d8b1c9e1${day}`,
          startsAt: at(day),
        }) as Event,
    );

    it('asks for one extra row and returns a cursor when there are more', async () => {
      repository.findPage.mockResolvedValue(events);

      const page = await service.findAll({ limit: 2 });

      expect(repository.findPage.mock.calls[0]).toEqual([3, undefined]);
      expect(page.items).toEqual(events.slice(0, 2));
      expect(decodeCursor(page.nextCursor!)).toEqual({
        at: events[1].startsAt,
        id: events[1].id,
      });
    });

    it('returns no cursor on the last page', async () => {
      repository.findPage.mockResolvedValue(events.slice(0, 2));

      const page = await service.findAll({ limit: 2 });

      expect(page.nextCursor).toBeNull();
    });

    it('passes the decoded cursor to the repository', async () => {
      repository.findPage.mockResolvedValue([]);
      const cursor = encodeCursor({ at: at(2), id: events[1].id });

      await service.findAll({ limit: 2, cursor });

      expect(repository.findPage.mock.calls[0]).toEqual([
        3,
        { at: at(2), id: events[1].id },
      ]);
    });
  });

  describe('findOne', () => {
    it('returns an existing event', async () => {
      repository.findById.mockResolvedValue(event);

      await expect(service.findOne('event-1')).resolves.toBe(event);
      expect(repository.findById.mock.calls).toEqual([['event-1']]);
    });

    it('throws NotFoundException when the event does not exist', async () => {
      repository.findById.mockResolvedValue(null);

      await expect(service.findOne('missing')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('findSeats', () => {
    it('returns the seats of an existing event', async () => {
      const seats = [{ id: 'seat-1' }] as Seat[];
      repository.findById.mockResolvedValue(event);
      repository.findSeatsByEventId.mockResolvedValue(seats);

      await expect(service.findSeats('event-1')).resolves.toEqual(seats);
      expect(repository.findSeatsByEventId.mock.calls).toEqual([['event-1']]);
    });

    it('throws NotFoundException when the event does not exist', async () => {
      repository.findById.mockResolvedValue(null);

      await expect(service.findSeats('missing')).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(repository.findSeatsByEventId.mock.calls).toHaveLength(0);
    });
  });

  describe('create', () => {
    const dto: CreateEventDto = {
      name: 'Jazz Night',
      venue: 'Blue Note',
      startsAt: new Date('2026-12-05T21:00:00Z'),
      rows: ['A', 'B'],
      seatsPerRow: 3,
      priceCents: 12000,
    };

    it('creates one seat per row and position, numbered from 1', async () => {
      repository.createWithSeats.mockResolvedValue(event);

      await service.create(dto);

      const [, seats] = repository.createWithSeats.mock.calls[0];
      expect(seats).toEqual([
        { row: 'A', number: 1, priceCents: 12000 },
        { row: 'A', number: 2, priceCents: 12000 },
        { row: 'A', number: 3, priceCents: 12000 },
        { row: 'B', number: 1, priceCents: 12000 },
        { row: 'B', number: 2, priceCents: 12000 },
        { row: 'B', number: 3, priceCents: 12000 },
      ]);
    });

    it('passes the event fields, defaulting description to null', async () => {
      repository.createWithSeats.mockResolvedValue(event);

      await service.create(dto);

      const [newEvent] = repository.createWithSeats.mock.calls[0];
      expect(newEvent).toEqual({
        name: 'Jazz Night',
        description: null,
        venue: 'Blue Note',
        startsAt: dto.startsAt,
      });
    });

    it('returns the created event', async () => {
      repository.createWithSeats.mockResolvedValue(event);

      await expect(service.create(dto)).resolves.toBe(event);
    });
  });
});
