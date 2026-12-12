import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { optional } from '../config/env';
import { QueueModule } from '../queue/queue.module';
import { Hold } from './hold.entity';
import { HoldStrategy, parseHoldStrategy } from './hold-strategy';
import { HoldsController } from './holds.controller';
import { HoldsRepository } from './holds.repository';
import { HoldsService } from './holds.service';
import { OptimisticHoldsRepository } from './optimistic-holds.repository';
import { PessimisticHoldsRepository } from './pessimistic-holds.repository';

@Module({
  imports: [TypeOrmModule.forFeature([Hold]), QueueModule],
  controllers: [HoldsController],
  providers: [
    HoldsService,
    {
      provide: HoldsRepository,
      inject: [DataSource],
      useFactory: (dataSource: DataSource) =>
        parseHoldStrategy(optional('HOLD_STRATEGY')) === HoldStrategy.OPTIMISTIC
          ? new OptimisticHoldsRepository(dataSource)
          : new PessimisticHoldsRepository(dataSource),
    },
  ],
})
export class HoldsModule {}
