import { Injectable } from '@nestjs/common';
import { DataSource, In } from 'typeorm';
import { Seat, SeatStatus } from '../events/seat.entity';
import { Hold } from './hold.entity';
import { HoldResult, HoldsRepository, NewHold } from './holds.repository';

@Injectable()
export class TypeOrmHoldsRepository extends HoldsRepository {
  constructor(private readonly dataSource: DataSource) {
    super();
  }

  holdSeats(hold: NewHold): Promise<HoldResult> {
    return this.dataSource.transaction(async (manager) => {
      const seats = await manager.findBy(Seat, {
        id: In(hold.seatIds),
        eventId: hold.eventId,
      });
      if (seats.length !== hold.seatIds.length) {
        return { ok: false, reason: 'seats_not_found' };
      }
      if (seats.some((seat) => seat.status !== SeatStatus.AVAILABLE)) {
        return { ok: false, reason: 'seats_unavailable' };
      }

      await manager.update(
        Seat,
        { id: In(hold.seatIds) },
        { status: SeatStatus.HELD },
      );
      const saved = await manager.save(
        manager.create(Hold, {
          userId: hold.userId,
          eventId: hold.eventId,
          seats,
          expiresAt: hold.expiresAt,
        }),
      );
      return { ok: true, hold: saved };
    });
  }
}
