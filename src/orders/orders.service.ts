import { Injectable, NotFoundException } from '@nestjs/common';
import { PaginationQueryDto } from '../common/pagination/pagination-query.dto';
import { decodeCursor, Page, toPage } from '../common/pagination/pagination';
import { Order } from './order.entity';
import { OrdersRepository } from './orders.repository';

@Injectable()
export class OrdersService {
  constructor(private readonly orders: OrdersRepository) {}

  async findMine(
    userId: string,
    { limit, cursor }: PaginationQueryDto,
  ): Promise<Page<Order>> {
    const after = cursor ? decodeCursor(cursor) : undefined;
    const rows = await this.orders.findPageByUser(userId, limit + 1, after);
    return toPage(rows, limit, (order) => ({
      at: order.createdAt,
      id: order.id,
    }));
  }

  async findMineById(id: string, userId: string): Promise<Order> {
    const order = await this.orders.findByIdForUser(id, userId);
    if (!order) {
      throw new NotFoundException(`Order ${id} not found`);
    }
    return order;
  }
}
