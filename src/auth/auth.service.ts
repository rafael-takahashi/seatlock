import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { User, UserRole } from '../users/user.entity';
import { UsersRepository } from '../users/users.repository';
import { LoginDto } from './dto/login.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { SignupDto } from './dto/signup.dto';
import { RevokedReason } from './refresh-token.entity';
import { RefreshTokensRepository } from './refresh-tokens.repository';

export const REFRESH_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const REFRESH_REUSE_GRACE_MS = 10 * 1000;

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

export interface AccessTokenPayload {
  sub: string;
  role: UserRole;
}

export const hashRefreshToken = (token: string): string =>
  createHash('sha256').update(token).digest('hex');

@Injectable()
export class AuthService {
  private readonly dummyHash = argon2.hash('dummy-password');

  constructor(
    private readonly users: UsersRepository,
    private readonly refreshTokens: RefreshTokensRepository,
    private readonly jwt: JwtService,
  ) {}

  async signup(dto: SignupDto): Promise<void> {
    const passwordHash = await argon2.hash(dto.password);
    await this.users.createIfEmailFree({ email: dto.email, passwordHash });
  }

  async login(dto: LoginDto): Promise<TokenPair> {
    const user = await this.users.findByEmail(dto.email);
    const hash = user?.passwordHash ?? (await this.dummyHash);
    const valid = await argon2.verify(hash, dto.password);
    if (!user || !valid) {
      throw new UnauthorizedException('Invalid email or password');
    }
    return this.issueTokens(user);
  }

  async refresh(dto: RefreshTokenDto): Promise<TokenPair> {
    const stored = await this.refreshTokens.findByHash(
      hashRefreshToken(dto.refreshToken),
    );
    if (!stored || stored.expiresAt <= new Date()) {
      throw new UnauthorizedException('Invalid refresh token');
    }
    if (stored.revokedAt) {
      if (this.isReplayOfRotatedToken(stored.revokedReason, stored.revokedAt)) {
        await this.refreshTokens.revokeFamily(
          stored.familyId,
          RevokedReason.REUSE_DETECTED,
        );
      }
      throw new UnauthorizedException('Invalid refresh token');
    }
    const consumed = await this.refreshTokens.revoke(
      stored.id,
      RevokedReason.ROTATED,
    );
    if (!consumed) {
      throw new UnauthorizedException('Invalid refresh token');
    }
    const user = await this.users.findById(stored.userId);
    if (!user) {
      throw new UnauthorizedException('Invalid refresh token');
    }
    return this.issueTokens(user, stored.familyId);
  }

  async logout(dto: RefreshTokenDto): Promise<void> {
    await this.refreshTokens.revokeByHash(
      hashRefreshToken(dto.refreshToken),
      RevokedReason.LOGOUT,
    );
  }

  private isReplayOfRotatedToken(
    reason: RevokedReason | null,
    revokedAt: Date,
  ): boolean {
    return (
      reason === RevokedReason.ROTATED &&
      Date.now() - revokedAt.getTime() > REFRESH_REUSE_GRACE_MS
    );
  }

  private async issueTokens(
    user: User,
    familyId: string = randomUUID(),
  ): Promise<TokenPair> {
    const payload: AccessTokenPayload = { sub: user.id, role: user.role };
    const accessToken = await this.jwt.signAsync(payload);
    const refreshToken = randomBytes(32).toString('base64url');
    await this.refreshTokens.create({
      userId: user.id,
      familyId,
      tokenHash: hashRefreshToken(refreshToken),
      expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
    });
    return { accessToken, refreshToken };
  }
}
