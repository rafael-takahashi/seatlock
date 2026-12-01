import { BadRequestException } from '@nestjs/common';
import { parseIdempotencyKey } from './idempotency-key.decorator';

describe('parseIdempotencyKey', () => {
  it('returns the key as sent', () => {
    expect(parseIdempotencyKey('7c9e6679-7425-40de-944b-e07fc1f90ae7')).toBe(
      '7c9e6679-7425-40de-944b-e07fc1f90ae7',
    );
  });

  it.each([undefined, '', '   '])('rejects a missing key (%p)', (value) => {
    expect(() => parseIdempotencyKey(value)).toThrow(
      new BadRequestException('Idempotency-Key header is required'),
    );
  });

  it('rejects keys longer than 255 characters', () => {
    expect(() => parseIdempotencyKey('k'.repeat(256))).toThrow(
      'Idempotency-Key must be at most 255 characters',
    );
  });
});
