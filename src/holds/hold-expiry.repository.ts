export abstract class HoldExpiryRepository {
  abstract findOverdueIds(limit: number): Promise<string[]>;
  abstract expire(holdId: string): Promise<boolean>;
}
