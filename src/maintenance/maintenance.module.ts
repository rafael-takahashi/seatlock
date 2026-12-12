import { Module } from '@nestjs/common';
import { RefreshTokensModule } from '../auth/refresh-tokens.module';
import { QueueModule } from '../queue/queue.module';
import { MaintenanceProcessor } from './maintenance.processor';
import { MaintenanceScheduler } from './maintenance.scheduler';

@Module({
  imports: [QueueModule, RefreshTokensModule],
  providers: [MaintenanceProcessor, MaintenanceScheduler],
})
export class MaintenanceModule {}
