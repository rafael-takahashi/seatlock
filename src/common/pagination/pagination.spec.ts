import { BadRequestException } from '@nestjs/common';
import { decodeCursor, encodeCursor, toPage } from './pagination';

describe('pagination', () => {
  const cursor = {
    at: new Date('2026-11-27T12:34:56.789Z'),
    id: '0b6f4c0e-3c1a-4a52-9a37-2f5d8b1c9e10',
  };

  const encode = (value: unknown) =>
    Buffer.from(JSON.stringify(value)).toString('base64url');

  it('round-trips a cursor', () => {
    expect(decodeCursor(encodeCursor(cursor))).toEqual(cursor);
  });

  it.each([
    ['not base64 json', 'garbage!'],
    ['wrong shape', encode({ at: cursor.at, id: cursor.id })],
    ['wrong length', encode([cursor.at.toISOString()])],
    ['bad date', encode(['yesterday', cursor.id])],
    ['bad id', encode([cursor.at.toISOString(), 'not-a-uuid'])],
  ])('rejects a cursor that is %s', (_, raw) => {
    expect(() => decodeCursor(raw)).toThrow(BadRequestException);
  });

  describe('toPage', () => {
    const rows = [1, 2, 3].map((n) => ({
      id: `${n}`,
      at: new Date(Date.UTC(2026, 0, n)),
    }));
    const cursorOf = (row: (typeof rows)[number]) => row;

    it('returns a next cursor pointing at the last item when there are more rows', () => {
      const page = toPage(rows, 2, cursorOf);

      expect(page.items).toEqual(rows.slice(0, 2));
      expect(
        JSON.parse(Buffer.from(page.nextCursor!, 'base64url').toString()),
      ).toEqual([rows[1].at.toISOString(), rows[1].id]);
    });

    it('returns no next cursor on the last page', () => {
      const page = toPage(rows, 3, cursorOf);

      expect(page.items).toEqual(rows);
      expect(page.nextCursor).toBeNull();
    });
  });
});
