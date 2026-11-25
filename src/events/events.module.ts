import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Event } from './event.entity';
import { EventsController } from './events.controller';
import { EventsRepository } from './events.repository';
import { EventsService } from './events.service';
import { Seat } from './seat.entity';
import { TypeOrmEventsRepository } from './typeorm-events.repository';

@Module({
  imports: [TypeOrmModule.forFeature([Event, Seat])],
  controllers: [EventsController],
  providers: [
    EventsService,
    { provide: EventsRepository, useClass: TypeOrmEventsRepository },
  ],
})
export class EventsModule {}
