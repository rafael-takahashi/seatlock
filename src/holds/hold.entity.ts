import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  JoinTable,
  ManyToMany,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Event } from '../events/event.entity';
import { Seat } from '../events/seat.entity';
import { User } from '../users/user.entity';

export enum HoldStatus {
  ACTIVE = 'active',
  EXPIRED = 'expired',
  CONVERTED = 'converted',
}

@Entity('holds')
export class Hold {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  userId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user: User;

  @Column()
  eventId: string;

  @ManyToOne(() => Event, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'eventId' })
  event: Event;

  @ManyToMany(() => Seat)
  @JoinTable({
    name: 'hold_seats',
    joinColumn: { name: 'holdId' },
    inverseJoinColumn: { name: 'seatId' },
  })
  seats: Seat[];

  @Column({
    type: 'enum',
    enum: HoldStatus,
    enumName: 'hold_status',
    default: HoldStatus.ACTIVE,
  })
  status: HoldStatus;

  @Index()
  @Column({ type: 'timestamptz' })
  expiresAt: Date;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
