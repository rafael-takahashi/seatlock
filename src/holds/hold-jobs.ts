export const EXPIRE_HOLD = 'expire-hold';
export const SWEEP_EXPIRED_HOLDS = 'sweep-expired-holds';
export const SWEEP_EXPIRED_HOLDS_SCHEDULE = '*/15 * * * *';
export const SWEEP_BATCH_SIZE = 500;

export interface ExpireHoldData {
  holdId: string;
}

export function expireHoldJobId(holdId: string): string {
  return `${EXPIRE_HOLD}-${holdId}`;
}
