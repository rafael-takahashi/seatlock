import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
  VersionColumn,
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
  @PrimaryGeneratedColumn('uuid')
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

  @VersionColumn()
  version: number;
}
