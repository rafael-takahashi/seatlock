import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { AccessTokenPayload } from './auth.service';
import { AuthenticatedRequest } from './jwt-auth.guard';

export const CurrentUser = createParamDecorator(
  (_: unknown, context: ExecutionContext): AccessTokenPayload =>
    context.switchToHttp().getRequest<AuthenticatedRequest>().user,
);
