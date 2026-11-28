import { HttpException, HttpStatus, Logger } from '@nestjs/common';
import { Request } from 'express';
import { AccessTokenPayload } from '../../auth/auth.service';

export const REACHED_INTERCEPTOR = Symbol('reachedInterceptor');

export type LoggedRequest = Request & {
  user?: AccessTokenPayload;
  [REACHED_INTERCEPTOR]?: true;
};

export function statusOf(error: unknown): number {
  return error instanceof HttpException
    ? error.getStatus()
    : HttpStatus.INTERNAL_SERVER_ERROR;
}

export function requestLine(
  request: LoggedRequest,
  status: number,
  durationMs?: number,
): string {
  const route = (request.route as { path?: string } | undefined)?.path;
  const duration = durationMs === undefined ? '' : ` ${durationMs}ms`;
  const user = request.user ? ` user=${request.user.sub}` : '';
  return `${request.method} ${route ?? request.path} ${status}${duration}${user}`;
}

export function logByStatus(logger: Logger, status: number, line: string) {
  if (status >= 500) {
    logger.error(line);
  } else if (status >= 400) {
    logger.warn(line);
  } else {
    logger.log(line);
  }
}
