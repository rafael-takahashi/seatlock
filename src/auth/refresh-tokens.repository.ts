import { RefreshToken, RevokedReason } from './refresh-token.entity';

export interface NewRefreshToken {
  userId: string;
  familyId: string;
  tokenHash: string;
  expiresAt: Date;
}

export abstract class RefreshTokensRepository {
  abstract create(token: NewRefreshToken): Promise<void>;
  abstract findByHash(tokenHash: string): Promise<RefreshToken | null>;
  abstract revoke(id: string, reason: RevokedReason): Promise<boolean>;
  abstract revokeByHash(
    tokenHash: string,
    reason: RevokedReason,
  ): Promise<void>;
  abstract revokeFamily(familyId: string, reason: RevokedReason): Promise<void>;
  abstract deleteExpired(now: Date): Promise<number>;
}
