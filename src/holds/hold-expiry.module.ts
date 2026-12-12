import { Module } from '@nestjs/common';
import { HoldExpiryRepository } from './hold-expiry.repository';
import { HoldsProcessor } from './holds.processor';
import { TypeOrmHoldExpiryRepository } from './typeorm-hold-expiry.repository';

@Module({
  providers: [
    HoldsProcessor,
    { provide: HoldExpiryRepository, useClass: TypeOrmHoldExpiryRepository },
  ],
})
export class HoldExpiryModule {}
