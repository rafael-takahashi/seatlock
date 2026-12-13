export const SEND_CONFIRMATION = 'send-confirmation';
export const SWEEP_UNSENT_CONFIRMATIONS = 'sweep-unsent-confirmations';
export const SWEEP_UNSENT_CONFIRMATIONS_SCHEDULE = '*/15 * * * *';
export const CONFIRMATION_SWEEP_BATCH_SIZE = 500;
export const CONFIRMATION_SWEEP_MIN_AGE_MS = 5 * 60 * 1000;
export const MAX_SWEEP_ATTEMPTS = 5;

export interface SendConfirmationData {
  orderId: string;
}

export function sendConfirmationJobId(orderId: string): string {
  return `${SEND_CONFIRMATION}-${orderId}`;
}
