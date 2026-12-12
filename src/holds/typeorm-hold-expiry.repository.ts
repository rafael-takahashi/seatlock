import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { Seat, SeatStatus } from '../events/seat.entity';
import { Hold, HoldStatus } from './hold.entity';
import { HoldExpiryRepository } from './hold-expiry.repository';

@Injectable()
export class TypeOrmHoldExpiryRepository extends HoldExpiryRepository {
  constructor(private readonly dataSource: DataSource) {
    super();
  }

  async findOverdueIds(limit: number): Promise<string[]> {
    const rows = await this.dataSource
      .getRepository(Hold)
      .createQueryBuilder('h')
      .select('h.id', 'id')
      .where('h.status = :active', { active: HoldStatus.ACTIVE })
      .andWhere('h.expiresAt <= now()')
      .orderBy('h.expiresAt', 'ASC')
      .limit(limit)
      .getRawMany<{ id: string }>();
    return rows.map((row) => row.id);
  }

  expire(holdId: string): Promise<boolean> {
    return this.dataSource.transaction(async (manager) => {
      const expired = await manager
        .createQueryBuilder()
        .update(Hold)
        .set({ status: HoldStatus.EXPIRED })
        .where({ id: holdId, status: HoldStatus.ACTIVE })
        .execute();
      if (expired.affected !== 1) {
        return false;
      }

      const holdSeats: { seatId: string }[] = await manager.query(
        'SELECT "seatId" FROM hold_seats WHERE "holdId" = $1',
        [holdId],
      );
      const released = await manager
        .createQueryBuilder()
        .update(Seat)
        .set({ status: SeatStatus.AVAILABLE })
        .whereInIds(holdSeats.map((row) => row.seatId))
        .andWhere({ status: SeatStatus.HELD })
        .execute();
      if (released.affected !== holdSeats.length) {
        throw new Error(`Hold ${holdId} owns seats that are not held`);
      }
      return true;
    });
  }
}
