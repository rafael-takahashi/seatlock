export abstract class HoldExpiryRepository {
  abstract expire(holdId: string): Promise<boolean>;
  abstract expireOverdue(limit: number): Promise<number>;
}
