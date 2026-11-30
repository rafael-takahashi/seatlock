import { Hold } from './hold.entity';

export interface NewHold {
  userId: string;
  eventId: string;
  seatIds: string[];
  expiresAt: Date;
}

export type HoldResult =
  | { ok: true; hold: Hold }
  | { ok: false; reason: 'seats_not_found' | 'seats_unavailable' };

export abstract class HoldsRepository {
  abstract holdSeats(hold: NewHold): Promise<HoldResult>;
}
