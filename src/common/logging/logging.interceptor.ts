import {
  CallHandler,
  ExecutionContext,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import { Response } from 'express';
import { Observable, tap } from 'rxjs';
import {
  LoggedRequest,
  logByStatus,
  REACHED_INTERCEPTOR,
  requestLine,
  statusOf,
} from './request-log';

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
    request[REACHED_INTERCEPTOR] = true;

    return next.handle().pipe(
      tap({
        next: () => this.log(request, response.statusCode, startedAt),
        error: (error: unknown) =>
          this.log(request, statusOf(error), startedAt),
      }),
    );
  }

  private log(request: LoggedRequest, status: number, startedAt: number) {
    const durationMs = Math.round(performance.now() - startedAt);
    logByStatus(this.logger, status, requestLine(request, status, durationMs));
  }
}
