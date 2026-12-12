export const EXPIRE_HOLD = 'expire-hold';

export interface ExpireHoldData {
  holdId: string;
}

export function expireHoldJobId(holdId: string): string {
  return `${EXPIRE_HOLD}-${holdId}`;
}
