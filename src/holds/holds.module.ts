import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Hold } from './hold.entity';
import { HoldsController } from './holds.controller';
import { HoldsRepository } from './holds.repository';
import { HoldsService } from './holds.service';
import { TypeOrmHoldsRepository } from './typeorm-holds.repository';

@Module({
  imports: [TypeOrmModule.forFeature([Hold])],
  controllers: [HoldsController],
  providers: [
    HoldsService,
    { provide: HoldsRepository, useClass: TypeOrmHoldsRepository },
  ],
})
export class HoldsModule {}
