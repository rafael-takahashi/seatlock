import {
  CallHandler,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { Observable, tap } from 'rxjs';
import { AccessTokenPayload } from '../../auth/auth.service';

type LoggedRequest = Request & { user?: AccessTokenPayload };

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger('HTTP');

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') {
      return next.handle();
    }
    const http = context.switchToHttp();
    const request = http.getRequest<LoggedRequest>();
    const response = http.getResponse<Response>();
    const startedAt = performance.now();

    return next.handle().pipe(
      tap({
        next: () => this.log(request, response.statusCode, startedAt),
        error: (error: unknown) =>
          this.log(request, statusOf(error), startedAt),
      }),
    );
  }

  private log(request: LoggedRequest, status: number, startedAt: number) {
    const route = (request.route as { path?: string } | undefined)?.path;
    const durationMs = Math.round(performance.now() - startedAt);
    const user = request.user ? ` user=${request.user.sub}` : '';
    const line = `${request.method} ${route ?? request.path} ${status} ${durationMs}ms${user}`;

    if (status >= 500) {
      this.logger.error(line);
    } else if (status >= 400) {
      this.logger.warn(line);
    } else {
      this.logger.log(line);
    }
  }
}

function statusOf(error: unknown): number {
  return error instanceof HttpException
    ? error.getStatus()
    : HttpStatus.INTERNAL_SERVER_ERROR;
}
