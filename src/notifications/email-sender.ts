export interface Email {
  to: string;
  subject: string;
  body: string;
}

export class PermanentEmailError extends Error {}

export abstract class EmailSender {
  abstract send(email: Email): Promise<void>;
}
