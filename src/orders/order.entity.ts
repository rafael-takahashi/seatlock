import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  JoinTable,
  ManyToMany,
  ManyToOne,
  OneToOne,
  PrimaryColumn,
  Unique,
} from 'typeorm';
import { Event } from '../events/event.entity';
import { Seat } from '../events/seat.entity';
import { Hold } from '../holds/hold.entity';
import { User } from '../users/user.entity';

export enum OrderStatus {
  PENDING = 'pending',
  CONFIRMED = 'confirmed',
  CANCELLED = 'cancelled',
}

@Entity('orders')
@Index(['userId', 'createdAt', 'id'])
@Unique(['userId', 'idempotencyKey'])
export class Order {
  @PrimaryColumn({ type: 'uuid', default: () => 'uuidv7()' })
  id: string;

  @Column()
  userId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user: User;

  @Column()
  eventId: string;

  @ManyToOne(() => Event, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'eventId' })
  event: Event;

  @Column()
  holdId: string;

  @OneToOne(() => Hold, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'holdId' })
  hold: Hold;

  @ManyToMany(() => Seat)
  @JoinTable({
    name: 'order_seats',
    joinColumn: { name: 'orderId' },
    inverseJoinColumn: { name: 'seatId' },
  })
  seats: Seat[];

  @Column({ type: 'int' })
  totalCents: number;

  @Column({
    type: 'enum',
    enum: OrderStatus,
    enumName: 'order_status',
    default: OrderStatus.PENDING,
  })
  status: OrderStatus;

  @Column({ type: 'varchar', length: 255 })
  idempotencyKey: string;

  @CreateDateColumn({ type: 'timestamptz', precision: 3 })
  createdAt: Date;
}
