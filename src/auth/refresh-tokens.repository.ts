export interface NewRefreshToken {
  userId: string;
  tokenHash: string;
  expiresAt: Date;
}

export abstract class RefreshTokensRepository {
  abstract create(token: NewRefreshToken): Promise<void>;
}
