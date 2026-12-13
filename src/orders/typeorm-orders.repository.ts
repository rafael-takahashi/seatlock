import { Injectable } from '@nestjs/common';
import { DataSource, QueryFailedError } from 'typeorm';
import { Cursor } from '../common/pagination/pagination';
import { Seat, SeatStatus } from '../events/seat.entity';
import { Hold, HoldStatus } from '../holds/hold.entity';
import { Order, OrderStatus } from './order.entity';
import {
  CreateOrderResult,
  NewOrderFromHold,
  OrdersRepository,
} from './orders.repository';

const UNIQUE_VIOLATION = '23505';

class HoldNotConvertible extends Error {}

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof QueryFailedError &&
    (error.driverError as { code?: string }).code === UNIQUE_VIOLATION
  );
}

@Injectable()
export class TypeOrmOrdersRepository extends OrdersRepository {
  constructor(private readonly dataSource: DataSource) {
    super();
  }

  findPageByUser(
    userId: string,
    take: number,
    after?: Cursor,
  ): Promise<Order[]> {
    const query = this.dataSource
      .getRepository(Order)
      .createQueryBuilder('o')
      .where('o.userId = :userId', { userId })
      .orderBy('o.createdAt', 'DESC')
      .addOrderBy('o.id', 'DESC')
      .limit(take);
    if (after) {
      query.andWhere('(o.createdAt, o.id) < (:at, :id)', after);
    }
    return query.getMany();
  }

  findByIdForUser(id: string, userId: string): Promise<Order | null> {
    return this.dataSource.getRepository(Order).findOne({
      where: { id, userId },
      relations: { seats: true },
    });
  }

  findByIdempotencyKey(
    userId: string,
    idempotencyKey: string,
  ): Promise<Order | null> {
    return this.dataSource.getRepository(Order).findOne({
      where: { userId, idempotencyKey },
      relations: { seats: true },
    });
  }

  async createFromHold(order: NewOrderFromHold): Promise<CreateOrderResult> {
    try {
      const saved = await this.dataSource.transaction(async (manager) => {
        const converted = await manager
          .createQueryBuilder()
          .update(Hold)
          .set({ status: HoldStatus.CONVERTED })
          .where({
            id: order.holdId,
            userId: order.userId,
            status: HoldStatus.ACTIVE,
          })
          .andWhere('"expiresAt" > now()')
          .returning('*')
          .execute();
        if (converted.affected !== 1) {
          throw new HoldNotConvertible();
        }
        const [hold] = converted.raw as Hold[];

        const holdSeats: { seatId: string }[] = await manager.query(
          'SELECT "seatId" FROM hold_seats WHERE "holdId" = $1',
          [hold.id],
        );
        const sold = await manager
          .createQueryBuilder()
          .update(Seat)
          .set({ status: SeatStatus.SOLD })
          .whereInIds(holdSeats.map((row) => row.seatId))
          .andWhere({ status: SeatStatus.HELD })
          .returning('*')
          .execute();
        if (sold.affected !== holdSeats.length) {
          throw new Error(`Hold ${hold.id} owns seats that are not held`);
        }
        const seats = sold.raw as Seat[];

        const created = await manager.save(
          manager.create(Order, {
            userId: order.userId,
            eventId: hold.eventId,
            holdId: hold.id,
            seats,
            totalCents: seats.reduce((sum, seat) => sum + seat.priceCents, 0),
            status: OrderStatus.CONFIRMED,
            idempotencyKey: order.idempotencyKey,
          }),
        );
        return manager.findOneOrFail(Order, {
          where: { id: created.id },
          relations: { seats: true },
        });
      });
      return { ok: true, order: saved };
    } catch (error) {
      if (error instanceof HoldNotConvertible) {
        return this.holdFailure(order);
      }
      if (isUniqueViolation(error)) {
        return { ok: false, reason: 'duplicate_key' };
      }
      throw error;
    }
  }

  private async holdFailure(
    order: NewOrderFromHold,
  ): Promise<CreateOrderResult> {
    const hold = await this.dataSource
      .getRepository(Hold)
      .findOneBy({ id: order.holdId, userId: order.userId });
    return hold
      ? { ok: false, reason: 'hold_not_active' }
      : { ok: false, reason: 'hold_not_found' };
  }
}
