import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  Unique,
} from 'typeorm';
import { Event } from './event.entity';

export enum SeatStatus {
  AVAILABLE = 'available',
  HELD = 'held',
  SOLD = 'sold',
}

@Entity('seats')
@Unique(['eventId', 'row', 'number'])
export class Seat {
  @PrimaryColumn({ type: 'uuid', default: () => 'uuidv7()' })
  id: string;

  @Column()
  eventId: string;

  @ManyToOne(() => Event, (event) => event.seats, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'eventId' })
  event: Event;

  @Column()
  row: string;

  @Column({ type: 'int' })
  number: number;

  @Column({ type: 'int' })
  priceCents: number;

  @Column({
    type: 'enum',
    enum: SeatStatus,
    enumName: 'seat_status',
    default: SeatStatus.AVAILABLE,
  })
  status: SeatStatus;
}
