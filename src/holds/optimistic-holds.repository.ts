import { Injectable } from '@nestjs/common';
import { DataSource, In, QueryFailedError } from 'typeorm';
import { Seat, SeatStatus } from '../events/seat.entity';
import { Hold } from './hold.entity';
import { HoldResult, HoldsRepository, NewHold } from './holds.repository';

export const MAX_HOLD_ATTEMPTS = 2;
const DEADLOCK_DETECTED = '40P01';

class SeatsNotHeld extends Error {}

function isDeadlock(error: unknown): boolean {
  return (
    error instanceof QueryFailedError &&
    (error.driverError as { code?: string }).code === DEADLOCK_DETECTED
  );
}

@Injectable()
export class OptimisticHoldsRepository extends HoldsRepository {
  constructor(private readonly dataSource: DataSource) {
    super();
  }

  async holdSeats(hold: NewHold): Promise<HoldResult> {
    for (let attempt = 1; attempt <= MAX_HOLD_ATTEMPTS; attempt++) {
      try {
        return await this.attemptHold(hold);
      } catch (error) {
        if (error instanceof SeatsNotHeld) {
          return this.failureReason(hold);
        }
        if (!isDeadlock(error)) {
          throw error;
        }
      }
    }
    return { ok: false, reason: 'seats_unavailable' };
  }

  private attemptHold(hold: NewHold): Promise<HoldResult> {
    return this.dataSource.transaction(async (manager) => {
      const update = await manager
        .createQueryBuilder()
        .update(Seat)
        .set({ status: SeatStatus.HELD })
        .where({
          id: In(hold.seatIds),
          eventId: hold.eventId,
          status: SeatStatus.AVAILABLE,
        })
        .returning('*')
        .execute();
      if (update.affected !== hold.seatIds.length) {
        throw new SeatsNotHeld();
      }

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

  private async failureReason(hold: NewHold): Promise<HoldResult> {
    const found = await this.dataSource.getRepository(Seat).countBy({
      id: In(hold.seatIds),
      eventId: hold.eventId,
    });
    return found === hold.seatIds.length
      ? { ok: false, reason: 'seats_unavailable' }
      : { ok: false, reason: 'seats_not_found' };
  }
}
