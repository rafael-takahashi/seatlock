import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  Logger,
} from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import { STATUS_CODES } from 'node:http';
import {
  LoggedRequest,
  logByStatus,
  REACHED_INTERCEPTOR,
  requestLine,
  statusOf,
} from '../logging/request-log';

export interface ErrorResponse {
  statusCode: number;
  error: string;
  message: string | string[];
  path: string;
  timestamp: string;
}

const INTERNAL_MESSAGE = 'Internal server error';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('HTTP');

  constructor(private readonly adapterHost: HttpAdapterHost) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<LoggedRequest>();
    const status = statusOf(exception);

    if (!request[REACHED_INTERCEPTOR]) {
      logByStatus(this.logger, status, requestLine(request, status));
    }
    if (status >= 500) {
      this.logger.error(stackOf(exception));
    }

    const body: ErrorResponse = {
      statusCode: status,
      error: STATUS_CODES[status] ?? 'Error',
      message: messageOf(exception, status),
      path: request.path,
      timestamp: new Date().toISOString(),
    };
    this.adapterHost.httpAdapter.reply(http.getResponse(), body, status);
  }
}

function messageOf(exception: unknown, status: number): string | string[] {
  if (status >= 500 || !(exception instanceof HttpException)) {
    return INTERNAL_MESSAGE;
  }
  const response = exception.getResponse();
  if (typeof response === 'string') {
    return response;
  }
  const { message } = response as { message?: unknown };
  if (typeof message === 'string' || isStringArray(message)) {
    return message;
  }
  return exception.message;
}

function isStringArray(value: unknown): value is string[] {
  return (
    Array.isArray(value) && value.every((item) => typeof item === 'string')
  );
}

function stackOf(exception: unknown): string {
  return exception instanceof Error
    ? (exception.stack ?? exception.message)
    : String(exception);
}
