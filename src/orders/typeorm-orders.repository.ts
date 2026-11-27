import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Cursor } from '../common/pagination/pagination';
import { Order } from './order.entity';
import { OrdersRepository } from './orders.repository';

@Injectable()
export class TypeOrmOrdersRepository extends OrdersRepository {
  constructor(
    @InjectRepository(Order) private readonly orders: Repository<Order>,
  ) {
    super();
  }

  findPageByUser(
    userId: string,
    take: number,
    after?: Cursor,
  ): Promise<Order[]> {
    const query = this.orders
      .createQueryBuilder('o')
      .where('o.userId = :userId', { userId })
      .orderBy('o.createdAt', 'DESC')
      .addOrderBy('o.id', 'DESC')
      .limit(take);
    if (after) {
      query.andWhere('(o.createdAt, o.id) < (:at, :id)', after);
    }
    return query.getMany();
  }

  findByIdForUser(id: string, userId: string): Promise<Order | null> {
    return this.orders.findOne({
      where: { id, userId },
      relations: { seats: true },
    });
  }
}
