import { InjectQueue } from '@nestjs/bullmq';
import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Queue } from 'bullmq';
import { QUEUES } from '../queue/queues';
import { CreateHoldDto } from './dto/create-hold.dto';
import { Hold } from './hold.entity';
import { EXPIRE_HOLD, ExpireHoldData, expireHoldJobId } from './hold-jobs';
import { HoldsRepository } from './holds.repository';

export const HOLD_TTL_MS = 10 * 60 * 1000;

@Injectable()
export class HoldsService {
  private readonly logger = new Logger(HoldsService.name);

  constructor(
    private readonly holds: HoldsRepository,
    @InjectQueue(QUEUES.HOLDS)
    private readonly holdsQueue: Queue<ExpireHoldData>,
  ) {}

  async create(
    userId: string,
    eventId: string,
    dto: CreateHoldDto,
  ): Promise<Hold> {
    const result = await this.holds.holdSeats({
      userId,
      eventId,
      seatIds: dto.seatIds,
      expiresAt: new Date(Date.now() + HOLD_TTL_MS),
    });
    if (result.ok) {
      await this.scheduleExpiry(result.hold);
      return result.hold;
    }
    if (result.reason === 'seats_not_found') {
      throw new NotFoundException(`Seats not found for event ${eventId}`);
    }
    throw new ConflictException('One or more seats are not available');
  }

  private async scheduleExpiry(hold: Hold): Promise<void> {
    try {
      await this.holdsQueue.add(
        EXPIRE_HOLD,
        { holdId: hold.id },
        {
          jobId: expireHoldJobId(hold.id),
          delay: Math.max(0, hold.expiresAt.getTime() - Date.now()),
        },
      );
    } catch (error) {
      this.logger.error(
        `Could not schedule expiry for hold ${hold.id}`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }
}
