import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Seat } from './seat.entity';

@Entity('events')
export class Event {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  name: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column()
  venue: string;

  @Column({ type: 'timestamptz' })
  startsAt: Date;

  @OneToMany(() => Seat, (seat) => seat.event)
  seats: Seat[];

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
