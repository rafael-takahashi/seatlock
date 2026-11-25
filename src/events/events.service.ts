import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateEventDto } from './dto/create-event.dto';
import { Event } from './event.entity';
import { EventsRepository, NewSeat } from './events.repository';
import { Seat } from './seat.entity';

@Injectable()
export class EventsService {
  constructor(private readonly events: EventsRepository) {}

  findAll(): Promise<Event[]> {
    return this.events.findAll();
  }

  async findSeats(eventId: string): Promise<Seat[]> {
    const event = await this.events.findById(eventId);
    if (!event) {
      throw new NotFoundException(`Event ${eventId} not found`);
    }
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
