import { Module } from '@nestjs/common';
import { QueueModule } from '../queue/queue.module';
import { ConfirmationService } from './confirmation.service';
import { ConfirmationsRepository } from './confirmations.repository';
import { EmailSender } from './email-sender';
import { LoggingEmailSender } from './logging-email-sender';
import { NotificationsProcessor } from './notifications.processor';
import { NotificationsScheduler } from './notifications.scheduler';
import { TypeOrmConfirmationsRepository } from './typeorm-confirmations.repository';

@Module({
  imports: [QueueModule],
  providers: [
    NotificationsProcessor,
    NotificationsScheduler,
    ConfirmationService,
    { provide: EmailSender, useClass: LoggingEmailSender },
    {
      provide: ConfirmationsRepository,
      useClass: TypeOrmConfirmationsRepository,
    },
  ],
})
export class NotificationsModule {}
