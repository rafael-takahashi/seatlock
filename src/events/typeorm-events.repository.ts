import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Cursor } from '../common/pagination/pagination';
import { Event } from './event.entity';
import { EventsRepository, NewEvent, NewSeat } from './events.repository';
import { Seat } from './seat.entity';

@Injectable()
export class TypeOrmEventsRepository extends EventsRepository {
  constructor(
    @InjectRepository(Event) private readonly events: Repository<Event>,
    @InjectRepository(Seat) private readonly seats: Repository<Seat>,
  ) {
    super();
  }

  findPage(take: number, after?: Cursor): Promise<Event[]> {
    const query = this.events
      .createQueryBuilder('e')
      .orderBy('e.startsAt', 'ASC')
      .addOrderBy('e.id', 'ASC')
      .limit(take);
    if (after) {
      query.where('(e.startsAt, e.id) > (:at, :id)', after);
    }
    return query.getMany();
  }

  findById(id: string): Promise<Event | null> {
    return this.events.findOneBy({ id });
  }

  findSeatsByEventId(eventId: string): Promise<Seat[]> {
    return this.seats.find({
      where: { eventId },
      order: { row: 'ASC', number: 'ASC' },
    });
  }

  createWithSeats(event: NewEvent, seats: NewSeat[]): Promise<Event> {
    return this.events.manager.transaction(async (manager) => {
      const saved = await manager.save(manager.create(Event, event));
      await manager.insert(
        Seat,
        seats.map((seat) => ({ ...seat, eventId: saved.id })),
      );
      return saved;
    });
  }
}
