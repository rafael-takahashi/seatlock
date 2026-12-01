import {
  BadRequestException,
  createParamDecorator,
  ExecutionContext,
} from '@nestjs/common';
import { Request } from 'express';

export const IDEMPOTENCY_KEY_HEADER = 'Idempotency-Key';
export const IDEMPOTENCY_KEY_MAX_LENGTH = 255;

export function parseIdempotencyKey(value: string | undefined): string {
  if (value === undefined || value.trim() === '') {
    throw new BadRequestException(
      `${IDEMPOTENCY_KEY_HEADER} header is required`,
    );
  }
  if (value.length > IDEMPOTENCY_KEY_MAX_LENGTH) {
    throw new BadRequestException(
      `${IDEMPOTENCY_KEY_HEADER} must be at most ${IDEMPOTENCY_KEY_MAX_LENGTH} characters`,
    );
  }
  return value;
}

export const IdempotencyKey = createParamDecorator(
  (_: unknown, context: ExecutionContext): string =>
    parseIdempotencyKey(
      context
        .switchToHttp()
        .getRequest<Request>()
        .header(IDEMPOTENCY_KEY_HEADER),
    ),
);
