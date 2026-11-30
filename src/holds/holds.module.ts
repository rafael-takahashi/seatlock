import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { optional } from '../config/env';
import { Hold } from './hold.entity';
import { parseHoldStrategy } from './hold-strategy';
import { HoldsController } from './holds.controller';
import { HoldsRepository } from './holds.repository';
import { HoldsService } from './holds.service';
import { TypeOrmHoldsRepository } from './typeorm-holds.repository';

@Module({
  imports: [TypeOrmModule.forFeature([Hold])],
  controllers: [HoldsController],
  providers: [
    HoldsService,
    {
      provide: HoldsRepository,
      inject: [DataSource],
      useFactory: (dataSource: DataSource) =>
        new TypeOrmHoldsRepository(
          dataSource,
          parseHoldStrategy(optional('HOLD_STRATEGY')),
        ),
    },
  ],
})
export class HoldsModule {}
