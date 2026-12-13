import { Injectable, Logger } from '@nestjs/common';
import { Email, EmailSender } from './email-sender';

@Injectable()
export class LoggingEmailSender extends EmailSender {
  private readonly logger = new Logger('Email');

  send(email: Email): Promise<void> {
    this.logger.log(`To ${email.to}: ${email.subject} | ${email.body}`);
    return Promise.resolve();
  }
}
