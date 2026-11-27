import { Cursor } from '../common/pagination/pagination';
import { Order } from './order.entity';

export abstract class OrdersRepository {
  abstract findPageByUser(
    userId: string,
    take: number,
    after?: Cursor,
  ): Promise<Order[]>;
  abstract findByIdForUser(id: string, userId: string): Promise<Order | null>;
}
