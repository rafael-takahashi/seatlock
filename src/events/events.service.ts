import { Injectable, NotFoundException } from '@nestjs/common';
import { PaginationQueryDto } from '../common/pagination/pagination-query.dto';
import { decodeCursor, Page, toPage } from '../common/pagination/pagination';
import { CreateEventDto } from './dto/create-event.dto';
import { Event } from './event.entity';
import { EventsRepository, NewSeat } from './events.repository';
import { Seat } from './seat.entity';

@Injectable()
export class EventsService {
  constructor(private readonly events: EventsRepository) {}

  async findAll({ limit, cursor }: PaginationQueryDto): Promise<Page<Event>> {
    const after = cursor ? decodeCursor(cursor) : undefined;
    const rows = await this.events.findPage(limit + 1, after);
    return toPage(rows, limit, (event) => ({
      at: event.startsAt,
      id: event.id,
    }));
  }

  async findOne(id: string): Promise<Event> {
    const event = await this.events.findById(id);
    if (!event) {
      throw new NotFoundException(`Event ${id} not found`);
    }
    return event;
  }

  async findSeats(eventId: string): Promise<Seat[]> {
    await this.findOne(eventId);
    return this.events.findSeatsByEventId(eventId);
  }

  create(dto: CreateEventDto): Promise<Event> {
    const seats: NewSeat[] = dto.rows.flatMap((row) =>
      Array.from({ length: dto.seatsPerRow }, (_, i) => ({
        row,
        number: i + 1,
        priceCents: dto.priceCents,
      })),
    );

    return this.events.createWithSeats(
      {
        name: dto.name,
        description: dto.description ?? null,
        venue: dto.venue,
        startsAt: dto.startsAt,
      },
      seats,
    );
  }
}
