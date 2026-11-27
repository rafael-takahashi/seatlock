import { ConflictException, UnauthorizedException } from '@nestjs/common';
import * as argon2 from 'argon2';
import { User, UserRole } from '../users/user.entity';
import { UsersRepository } from '../users/users.repository';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let repository: jest.Mocked<UsersRepository>;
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
    repository = { findByEmail: jest.fn(), create: jest.fn() };
    service = new AuthService(repository);
  });

  describe('signup', () => {
    it('stores an argon2 hash, never the plain password', async () => {
      repository.findByEmail.mockResolvedValue(null);
      repository.create.mockImplementation(({ email, passwordHash }) =>
        Promise.resolve({
          id: 'user-1',
          email,
          passwordHash,
          role: UserRole.USER,
          createdAt: new Date(),
        }),
      );

      await service.signup(credentials);

      const [saved] = repository.create.mock.calls[0];
      expect(saved.email).toBe(credentials.email);
      expect(saved.passwordHash).not.toBe(credentials.password);
      expect(saved.passwordHash.startsWith('$argon2id$')).toBe(true);
      expect(
        await argon2.verify(saved.passwordHash, credentials.password),
      ).toBe(true);
    });

    it('does not return the password hash', async () => {
      repository.findByEmail.mockResolvedValue(null);
      repository.create.mockResolvedValue(await userWith(credentials.password));

      const result = await service.signup(credentials);

      expect(result).not.toHaveProperty('passwordHash');
      expect(result).toMatchObject({ id: 'user-1', email: credentials.email });
    });

    it('throws ConflictException when the email is taken', async () => {
      repository.findByEmail.mockResolvedValue(
        await userWith(credentials.password),
      );

      await expect(service.signup(credentials)).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(repository.create.mock.calls).toHaveLength(0);
    });
  });

  describe('login', () => {
    it('returns the user without the hash for valid credentials', async () => {
      repository.findByEmail.mockResolvedValue(
        await userWith(credentials.password),
      );

      const result = await service.login(credentials);

      expect(result).toMatchObject({ id: 'user-1', email: credentials.email });
      expect(result).not.toHaveProperty('passwordHash');
    });

    it('throws UnauthorizedException for a wrong password', async () => {
      repository.findByEmail.mockResolvedValue(await userWith('other-pass'));

      await expect(service.login(credentials)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
    });

    it('throws the same UnauthorizedException for an unknown email', async () => {
      repository.findByEmail.mockResolvedValue(null);

      await expect(service.login(credentials)).rejects.toThrow(
        'Invalid email or password',
      );
    });
  });
});
