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

  expireOverdue(limit: number): Promise<number> {
    return this.dataSource.transaction(async (manager) => {
      const [counts]: { holds: number; owned: number; released: number }[] =
        await manager.query(
          `
          WITH expired AS (
            UPDATE holds SET status = 'expired'
            WHERE id IN (
              SELECT id FROM holds
              WHERE status = 'active' AND "expiresAt" <= now()
              ORDER BY "expiresAt"
              LIMIT $1
              FOR UPDATE SKIP LOCKED
            )
            RETURNING id
          ),
          owned AS (
            SELECT "seatId" FROM hold_seats WHERE "holdId" IN (SELECT id FROM expired)
          ),
          released AS (
            UPDATE seats SET status = 'available'
            WHERE id IN (SELECT "seatId" FROM owned) AND status = 'held'
            RETURNING id
          )
          SELECT
            (SELECT count(*) FROM expired)::int AS holds,
            (SELECT count(*) FROM owned)::int AS owned,
            (SELECT count(*) FROM released)::int AS released
          `,
          [limit],
        );
      if (counts.released !== counts.owned) {
        throw new Error(
          `Overdue holds owned ${counts.owned} seats but only ${counts.released} were held`,
        );
      }
      return counts.holds;
    });
  }
}
