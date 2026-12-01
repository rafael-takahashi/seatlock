import { Cursor } from '../common/pagination/pagination';
import { Order } from './order.entity';

export interface NewOrderFromHold {
  userId: string;
  holdId: string;
  idempotencyKey: string;
}

export type CreateOrderResult =
  | { ok: true; order: Order }
  | {
      ok: false;
      reason: 'hold_not_found' | 'hold_not_active' | 'duplicate_key';
    };

export abstract class OrdersRepository {
  abstract findPageByUser(
    userId: string,
    take: number,
    after?: Cursor,
  ): Promise<Order[]>;
  abstract findByIdForUser(id: string, userId: string): Promise<Order | null>;
  abstract findByIdempotencyKey(
    userId: string,
    idempotencyKey: string,
  ): Promise<Order | null>;
  abstract createFromHold(order: NewOrderFromHold): Promise<CreateOrderResult>;
}
