import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CreateHoldDto } from './dto/create-hold.dto';
import { Hold } from './hold.entity';
import { HoldsRepository } from './holds.repository';

export const HOLD_TTL_MS = 10 * 60 * 1000;

@Injectable()
export class HoldsService {
  constructor(private readonly holds: HoldsRepository) {}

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
      return result.hold;
    }
    if (result.reason === 'seats_not_found') {
      throw new NotFoundException(`Seats not found for event ${eventId}`);
    }
    throw new ConflictException('One or more seats are not available');
  }
}
