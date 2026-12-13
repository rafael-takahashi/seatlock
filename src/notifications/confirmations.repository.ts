export interface PendingConfirmation {
  orderId: string;
  email: string;
  totalCents: number;
}

export abstract class ConfirmationsRepository {
  abstract findPending(orderId: string): Promise<PendingConfirmation | null>;
  abstract findUnsent(limit: number, createdBefore: Date): Promise<string[]>;
  abstract markSent(orderId: string): Promise<boolean>;
  abstract markFailed(orderId: string, error: string): Promise<void>;
  abstract recordFailedAttempt(
    orderId: string,
    error: string,
    maxAttempts: number,
  ): Promise<boolean>;
}
