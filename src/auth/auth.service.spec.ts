import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { User, UserRole } from '../users/user.entity';
import { UsersRepository } from '../users/users.repository';
import {
  AccessTokenPayload,
  AuthService,
  REFRESH_REUSE_GRACE_MS,
  REFRESH_TOKEN_TTL_MS,
  hashRefreshToken,
} from './auth.service';
import { RefreshToken, RevokedReason } from './refresh-token.entity';
import { RefreshTokensRepository } from './refresh-tokens.repository';

describe('AuthService', () => {
  let users: jest.Mocked<UsersRepository>;
  let refreshTokens: jest.Mocked<RefreshTokensRepository>;
  let signAsync: jest.Mock<Promise<string>, [AccessTokenPayload]>;
  let service: AuthService;

  const credentials = { email: 'ana@example.com', password: 'correct-horse' };

  const userWith = async (password: string): Promise<User> => ({
    id: 'user-1',
    email: credentials.email,
    passwordHash: await argon2.hash(password),
    role: UserRole.USER,
    createdAt: new Date('2026-01-01'),
  });

  beforeEach(() => {
    users = {
      findById: jest.fn(),
      findByEmail: jest.fn(),
      createIfEmailFree: jest.fn(),
    };
    refreshTokens = {
      create: jest.fn().mockResolvedValue(undefined),
      findByHash: jest.fn(),
      revoke: jest.fn(),
      revokeByHash: jest.fn().mockResolvedValue(undefined),
      revokeFamily: jest.fn().mockResolvedValue(undefined),
      deleteExpired: jest.fn(),
    };
    signAsync = jest
      .fn<Promise<string>, [AccessTokenPayload]>()
      .mockResolvedValue('signed-access-token');
    service = new AuthService(users, refreshTokens, {
      signAsync,
    } as unknown as JwtService);
  });

  describe('signup', () => {
    it('stores an argon2 hash, never the plain password', async () => {
      users.createIfEmailFree.mockResolvedValue(true);

      await service.signup(credentials);

      const [saved] = users.createIfEmailFree.mock.calls[0];
      expect(saved.email).toBe(credentials.email);
      expect(saved.passwordHash).not.toBe(credentials.password);
      expect(saved.passwordHash.startsWith('$argon2id$')).toBe(true);
      expect(
        await argon2.verify(saved.passwordHash, credentials.password),
      ).toBe(true);
    });

    it('resolves the same way whether or not the email is taken', async () => {
      users.createIfEmailFree.mockResolvedValueOnce(true);
      const created = await service.signup(credentials);

      users.createIfEmailFree.mockResolvedValueOnce(false);
      const taken = await service.signup(credentials);

      expect(created).toBeUndefined();
      expect(taken).toBeUndefined();
    });

    it('hashes the password even when the email is taken', async () => {
      users.createIfEmailFree.mockResolvedValue(false);

      await service.signup(credentials);

      const [saved] = users.createIfEmailFree.mock.calls[0];
      expect(saved.passwordHash.startsWith('$argon2id$')).toBe(true);
    });
  });

  describe('login', () => {
    beforeEach(async () => {
      users.findByEmail.mockResolvedValue(await userWith(credentials.password));
    });

    it('returns an access token signed with the user id and role', async () => {
      const result = await service.login(credentials);

      expect(result.accessToken).toBe('signed-access-token');
      expect(signAsync.mock.calls[0][0]).toEqual({
        sub: 'user-1',
        role: UserRole.USER,
      });
    });

    it('stores only the sha256 hash of the refresh token', async () => {
      const { refreshToken } = await service.login(credentials);

      const [stored] = refreshTokens.create.mock.calls[0];
      expect(stored.userId).toBe('user-1');
      expect(stored.familyId).toEqual(expect.any(String));
      expect(stored.tokenHash).toBe(hashRefreshToken(refreshToken));
      expect(stored.tokenHash).not.toBe(refreshToken);
    });

    it('issues a random refresh token that expires in 7 days', async () => {
      const before = Date.now();
      const first = await service.login(credentials);
      const second = await service.login(credentials);

      expect(first.refreshToken).not.toBe(second.refreshToken);
      const [stored] = refreshTokens.create.mock.calls[0];
      expect(stored.expiresAt.getTime()).toBeGreaterThanOrEqual(
        before + REFRESH_TOKEN_TTL_MS,
      );
      expect(stored.expiresAt.getTime()).toBeLessThanOrEqual(
        Date.now() + REFRESH_TOKEN_TTL_MS,
      );
    });

    it('throws UnauthorizedException for a wrong password', async () => {
      users.findByEmail.mockResolvedValue(await userWith('other-pass'));

      await expect(service.login(credentials)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(refreshTokens.create.mock.calls).toHaveLength(0);
    });

    it('throws the same UnauthorizedException for an unknown email', async () => {
      users.findByEmail.mockResolvedValue(null);

      await expect(service.login(credentials)).rejects.toThrow(
        'Invalid email or password',
      );
    });
  });

  describe('refresh', () => {
    const presented = 'presented-refresh-token';

    const storedToken = (overrides: Partial<RefreshToken> = {}) =>
      ({
        id: 'token-1',
        userId: 'user-1',
        familyId: 'family-1',
        tokenHash: hashRefreshToken(presented),
        expiresAt: new Date(Date.now() + 60_000),
        revokedAt: null,
        revokedReason: null,
        createdAt: new Date(),
        ...overrides,
      }) as RefreshToken;

    const rotatedAgo = (ms: number) =>
      storedToken({
        revokedAt: new Date(Date.now() - ms),
        revokedReason: RevokedReason.ROTATED,
      });

    const expectRejected = async () => {
      await expect(
        service.refresh({ refreshToken: presented }),
      ).rejects.toBeInstanceOf(UnauthorizedException);
      expect(refreshTokens.create.mock.calls).toHaveLength(0);
    };

    beforeEach(async () => {
      users.findById.mockResolvedValue(await userWith(credentials.password));
    });

    it('looks the token up by its hash', async () => {
      refreshTokens.findByHash.mockResolvedValue(storedToken());
      refreshTokens.revoke.mockResolvedValue(true);

      await service.refresh({ refreshToken: presented });

      expect(refreshTokens.findByHash.mock.calls[0][0]).toBe(
        hashRefreshToken(presented),
      );
    });

    it('rotates the token and keeps the new one in the same family', async () => {
      refreshTokens.findByHash.mockResolvedValue(storedToken());
      refreshTokens.revoke.mockResolvedValue(true);

      const result = await service.refresh({ refreshToken: presented });

      expect(refreshTokens.revoke.mock.calls[0]).toEqual([
        'token-1',
        RevokedReason.ROTATED,
      ]);
      expect(result.accessToken).toBe('signed-access-token');
      expect(result.refreshToken).not.toBe(presented);
      const [stored] = refreshTokens.create.mock.calls[0];
      expect(stored.familyId).toBe('family-1');
      expect(stored.tokenHash).toBe(hashRefreshToken(result.refreshToken));
    });

    it('rejects an unknown token', async () => {
      refreshTokens.findByHash.mockResolvedValue(null);

      await expectRejected();
    });

    it('rejects an expired token', async () => {
      refreshTokens.findByHash.mockResolvedValue(
        storedToken({ expiresAt: new Date(Date.now() - 1000) }),
      );

      await expectRejected();
    });

    it('revokes the family when a rotated token is replayed after the grace period', async () => {
      refreshTokens.findByHash.mockResolvedValue(
        rotatedAgo(REFRESH_REUSE_GRACE_MS + 1000),
      );

      await expectRejected();
      expect(refreshTokens.revokeFamily.mock.calls[0]).toEqual([
        'family-1',
        RevokedReason.REUSE_DETECTED,
      ]);
    });

    it('only rejects a rotated token replayed within the grace period', async () => {
      refreshTokens.findByHash.mockResolvedValue(rotatedAgo(1000));

      await expectRejected();
      expect(refreshTokens.revokeFamily.mock.calls).toHaveLength(0);
    });

    it('only rejects a logged-out token', async () => {
      refreshTokens.findByHash.mockResolvedValue(
        storedToken({
          revokedAt: new Date(Date.now() - REFRESH_REUSE_GRACE_MS * 10),
          revokedReason: RevokedReason.LOGOUT,
        }),
      );

      await expectRejected();
      expect(refreshTokens.revokeFamily.mock.calls).toHaveLength(0);
    });

    it('only rejects the loser of a concurrent rotation', async () => {
      refreshTokens.findByHash.mockResolvedValue(storedToken());
      refreshTokens.revoke.mockResolvedValue(false);

      await expectRejected();
      expect(refreshTokens.revokeFamily.mock.calls).toHaveLength(0);
    });
  });

  describe('logout', () => {
    it('revokes the token by its hash with the logout reason', async () => {
      await service.logout({ refreshToken: 'some-token' });

      expect(refreshTokens.revokeByHash.mock.calls[0]).toEqual([
        hashRefreshToken('some-token'),
        RevokedReason.LOGOUT,
      ]);
    });
  });
});
