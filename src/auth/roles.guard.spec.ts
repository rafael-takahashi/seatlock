import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UserRole } from '../users/user.entity';
import { AccessTokenPayload } from './auth.service';
import { Roles } from './roles.decorator';
import { RolesGuard } from './roles.guard';

describe('RolesGuard', () => {
  const guard = new RolesGuard(new Reflector());

  class OpenController {}

  @Roles(UserRole.ADMIN)
  class AdminController {}

  const handler = () => undefined;

  const contextFor = (
    controller: typeof OpenController,
    user?: AccessTokenPayload,
  ) =>
    ({
      getHandler: () => handler,
      getClass: () => controller,
      switchToHttp: () => ({ getRequest: () => ({ user }) }),
    }) as unknown as ExecutionContext;

  const admin: AccessTokenPayload = { sub: 'user-1', role: UserRole.ADMIN };
  const regular: AccessTokenPayload = { sub: 'user-2', role: UserRole.USER };

  it('allows any authenticated user when no roles are required', () => {
    expect(guard.canActivate(contextFor(OpenController, regular))).toBe(true);
  });

  it('allows a user with a required role', () => {
    expect(guard.canActivate(contextFor(AdminController, admin))).toBe(true);
  });

  it('forbids a user without a required role', () => {
    expect(() =>
      guard.canActivate(contextFor(AdminController, regular)),
    ).toThrow(ForbiddenException);
  });

  it('forbids when there is no user on the request', () => {
    expect(() => guard.canActivate(contextFor(AdminController))).toThrow(
      ForbiddenException,
    );
  });
});
