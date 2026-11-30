import { Injectable } from '@nestjs/common';
import { DataSource, In } from 'typeorm';
import { Seat, SeatStatus } from '../events/seat.entity';
import { Hold } from './hold.entity';
import { HoldResult, HoldsRepository, NewHold } from './holds.repository';

@Injectable()
export class PessimisticHoldsRepository extends HoldsRepository {
  constructor(private readonly dataSource: DataSource) {
    super();
  }

  holdSeats(hold: NewHold): Promise<HoldResult> {
    return this.dataSource.transaction(async (manager) => {
      const seats = await manager.find(Seat, {
        where: { id: In(hold.seatIds), eventId: hold.eventId },
        order: { id: 'ASC' },
        lock: { mode: 'pessimistic_write' },
      });
      if (seats.length !== hold.seatIds.length) {
        return { ok: false, reason: 'seats_not_found' };
      }
      if (seats.some((seat) => seat.status !== SeatStatus.AVAILABLE)) {
        return { ok: false, reason: 'seats_unavailable' };
      }

      const update = await manager
        .createQueryBuilder()
        .update(Seat)
        .set({ status: SeatStatus.HELD })
        .whereInIds(hold.seatIds)
        .returning('*')
        .execute();

      const saved = await manager.save(
        manager.create(Hold, {
          userId: hold.userId,
          eventId: hold.eventId,
          seats: update.raw as Seat[],
          expiresAt: hold.expiresAt,
        }),
      );
      return { ok: true, hold: saved };
    });
  }
}
