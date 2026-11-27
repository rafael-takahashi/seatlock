import { BadRequestException } from '@nestjs/common';
import { isISO8601, isUUID } from 'class-validator';

export interface Cursor {
  at: Date;
  id: string;
}

export interface Page<T> {
  items: T[];
  nextCursor: string | null;
}

export function encodeCursor({ at, id }: Cursor): string {
  return Buffer.from(JSON.stringify([at.toISOString(), id])).toString(
    'base64url',
  );
}

export function decodeCursor(raw: string): Cursor {
  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8'));
  } catch {
    throw new BadRequestException('Invalid cursor');
  }
  if (
    !Array.isArray(parsed) ||
    parsed.length !== 2 ||
    !isISO8601(parsed[0], { strict: true }) ||
    !isUUID(parsed[1])
  ) {
    throw new BadRequestException('Invalid cursor');
  }
  const [at, id] = parsed as [string, string];
  return { at: new Date(at), id };
}

export function toPage<T>(
  rows: T[],
  limit: number,
  cursorOf: (row: T) => Cursor,
): Page<T> {
  const items = rows.slice(0, limit);
  const hasMore = rows.length > limit;
  return {
    items,
    nextCursor: hasMore
      ? encodeCursor(cursorOf(items[items.length - 1]))
      : null,
  };
}
