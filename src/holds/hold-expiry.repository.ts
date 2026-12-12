export abstract class HoldExpiryRepository {
  abstract expire(holdId: string): Promise<boolean>;
}
