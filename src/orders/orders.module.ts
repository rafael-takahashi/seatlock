import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { QueueModule } from '../queue/queue.module';
import { Order } from './order.entity';
import { OrdersController } from './orders.controller';
import { OrdersRepository } from './orders.repository';
import { OrdersService } from './orders.service';
import { TypeOrmOrdersRepository } from './typeorm-orders.repository';

@Module({
  imports: [TypeOrmModule.forFeature([Order]), QueueModule],
  controllers: [OrdersController],
  providers: [
    OrdersService,
    { provide: OrdersRepository, useClass: TypeOrmOrdersRepository },
  ],
})
export class OrdersModule {}
