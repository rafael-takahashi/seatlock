import { Order } from './order.entity';

export abstract class OrdersRepository {
  abstract findByUser(userId: string): Promise<Order[]>;
  abstract findByIdForUser(id: string, userId: string): Promise<Order | null>;
}
