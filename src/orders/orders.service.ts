import { Injectable, NotFoundException } from '@nestjs/common';
import { Order } from './order.entity';
import { OrdersRepository } from './orders.repository';

@Injectable()
export class OrdersService {
  constructor(private readonly orders: OrdersRepository) {}

  findMine(userId: string): Promise<Order[]> {
    return this.orders.findByUser(userId);
  }

  async findMineById(id: string, userId: string): Promise<Order> {
    const order = await this.orders.findByIdForUser(id, userId);
    if (!order) {
      throw new NotFoundException(`Order ${id} not found`);
    }
    return order;
  }
}
