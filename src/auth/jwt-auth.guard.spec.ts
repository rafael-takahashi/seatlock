import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { UserRole } from '../users/user.entity';
import { AccessTokenPayload } from './auth.service';
import { AuthenticatedRequest, JwtAuthGuard } from './jwt-auth.guard';
import { IS_PUBLIC_KEY, Public } from './public.decorator';

describe('JwtAuthGuard', () => {
  const jwt = new JwtService({ secret: 'test-secret' });
  const guard = new JwtAuthGuard(jwt, new Reflector());
  const payload: AccessTokenPayload = { sub: 'user-1', role: UserRole.USER };

  class ProtectedController {}

  @Public()
  class PublicController {}

  const handler = () => undefined;

  const contextFor = (
    authorization: string | undefined,
    controller: typeof ProtectedController = ProtectedController,
  ) => {
    const request = { headers: { authorization } } as AuthenticatedRequest;
    const context = {
      getHandler: () => handler,
      getClass: () => controller,
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext;
    return { context, request };
  };

  it('lets public routes through without a token', async () => {
    expect(Reflect.getMetadata(IS_PUBLIC_KEY, PublicController)).toBe(true);
    const { context } = contextFor(undefined, PublicController);

    await expect(guard.canActivate(context)).resolves.toBe(true);
  });

  it('attaches the token payload to the request for a valid token', async () => {
    const token = await jwt.signAsync(payload);
    const { context, request } = contextFor(`Bearer ${token}`);

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(request.user).toMatchObject(payload);
  });

  it.each([
    ['no header', undefined],
    ['wrong scheme', 'Basic abc'],
    ['empty bearer', 'Bearer '],
  ])('rejects %s', async (_, header) => {
    const { context } = contextFor(header);

    await expect(guard.canActivate(context)).rejects.toThrow(
      'Missing access token',
    );
  });

  it('rejects a token signed with another secret', async () => {
    const forged = await new JwtService({ secret: 'other' }).signAsync(payload);
    const { context } = contextFor(`Bearer ${forged}`);

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('rejects an expired token', async () => {
    const expired = await jwt.signAsync(payload, { expiresIn: -1 });
    const { context } = contextFor(`Bearer ${expired}`);

    await expect(guard.canActivate(context)).rejects.toThrow(
      'Invalid access token',
    );
  });
});
