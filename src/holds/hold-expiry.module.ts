import { Module } from '@nestjs/common';
import { QueueModule } from '../queue/queue.module';
import { HoldExpiryRepository } from './hold-expiry.repository';
import { HoldExpiryScheduler } from './hold-expiry.scheduler';
import { HoldsProcessor } from './holds.processor';
import { TypeOrmHoldExpiryRepository } from './typeorm-hold-expiry.repository';

@Module({
  imports: [QueueModule],
  providers: [
    HoldsProcessor,
    HoldExpiryScheduler,
    { provide: HoldExpiryRepository, useClass: TypeOrmHoldExpiryRepository },
  ],
})
export class HoldExpiryModule {}
