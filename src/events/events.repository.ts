import { Cursor } from '../common/pagination/pagination';
import { Event } from './event.entity';
import { Seat } from './seat.entity';

export interface NewEvent {
  name: string;
  description: string | null;
  venue: string;
  startsAt: Date;
}

export interface NewSeat {
  row: string;
  number: number;
  priceCents: number;
}

export abstract class EventsRepository {
  abstract findPage(take: number, after?: Cursor): Promise<Event[]>;
  abstract findById(id: string): Promise<Event | null>;
  abstract findSeatsByEventId(eventId: string): Promise<Seat[]>;
  abstract createWithSeats(event: NewEvent, seats: NewSeat[]): Promise<Event>;
}
