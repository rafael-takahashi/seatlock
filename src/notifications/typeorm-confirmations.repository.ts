import { Injectable } from '@nestjs/common';
import { DataSource, IsNull } from 'typeorm';
import { Order, OrderStatus } from '../orders/order.entity';
import {
  ConfirmationsRepository,
  PendingConfirmation,
} from './confirmations.repository';

const PENDING = {
  confirmationSentAt: IsNull(),
  confirmationFailedAt: IsNull(),
};

@Injectable()
export class TypeOrmConfirmationsRepository extends ConfirmationsRepository {
  constructor(private readonly dataSource: DataSource) {
    super();
  }

  async findPending(orderId: string): Promise<PendingConfirmation | null> {
    const [row]: PendingConfirmation[] = await this.dataSource.query(
      `SELECT o.id AS "orderId", u.email, o."totalCents"
       FROM orders o JOIN users u ON u.id = o."userId"
       WHERE o.id = $1
         AND o."confirmationSentAt" IS NULL
         AND o."confirmationFailedAt" IS NULL`,
      [orderId],
    );
    return row ?? null;
  }

  async findUnsent(limit: number, createdBefore: Date): Promise<string[]> {
    const rows: { id: string }[] = await this.dataSource.query(
      `SELECT id FROM orders
       WHERE status = $1
         AND "confirmationSentAt" IS NULL
         AND "confirmationFailedAt" IS NULL
         AND "createdAt" < $2
       ORDER BY "createdAt"
       LIMIT $3`,
      [OrderStatus.CONFIRMED, createdBefore, limit],
    );
    return rows.map((row) => row.id);
  }

  async markSent(orderId: string): Promise<boolean> {
    const result = await this.dataSource
      .createQueryBuilder()
      .update(Order)
      .set({ confirmationSentAt: () => 'now()' })
      .where({ id: orderId, confirmationSentAt: IsNull() })
      .execute();
    return result.affected === 1;
  }

  async markFailed(orderId: string, error: string): Promise<void> {
    await this.dataSource
      .createQueryBuilder()
      .update(Order)
      .set({ confirmationFailedAt: () => 'now()', confirmationError: error })
      .where({ id: orderId, ...PENDING })
      .execute();
  }

  async recordFailedAttempt(
    orderId: string,
    error: string,
    maxAttempts: number,
  ): Promise<boolean> {
    const result = await this.dataSource
      .createQueryBuilder()
      .update(Order)
      .set({
        confirmationAttempts: () => '"confirmationAttempts" + 1',
        confirmationError: error,
        confirmationFailedAt: () =>
          'CASE WHEN "confirmationAttempts" + 1 >= :maxAttempts THEN now() END',
      })
      .where({ id: orderId, ...PENDING })
      .setParameter('maxAttempts', maxAttempts)
      .returning(['confirmationFailedAt'])
      .execute();
    const [row] = result.raw as { confirmationFailedAt: Date | null }[];
    return row?.confirmationFailedAt != null;
  }
}
