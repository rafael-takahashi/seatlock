import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Order } from './order.entity';
import { OrdersRepository } from './orders.repository';

@Injectable()
export class TypeOrmOrdersRepository extends OrdersRepository {
  constructor(
    @InjectRepository(Order) private readonly orders: Repository<Order>,
  ) {
    super();
  }

  findByUser(userId: string): Promise<Order[]> {
    return this.orders.find({
      where: { userId },
      order: { createdAt: 'DESC' },
    });
  }

  findByIdForUser(id: string, userId: string): Promise<Order | null> {
    return this.orders.findOne({
      where: { id, userId },
      relations: { seats: true },
    });
  }
}
