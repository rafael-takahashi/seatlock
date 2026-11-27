import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Seat } from './seat.entity';

@Entity('events')
@Index(['startsAt', 'id'])
export class Event {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  name: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column()
  venue: string;

  @Column({ type: 'timestamptz', precision: 3 })
  startsAt: Date;

  @OneToMany(() => Seat, (seat) => seat.event)
  seats: Seat[];

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
