import { InvalidPaginationCursorException } from '../common/exceptions/domain.exception';
import { encodeCursor } from './pagination-cursor.util';
import { decodeSearchCursor, encodeSearchCursor } from './search-cursor.util';

const PUBLIC_ID = 'dQw4w9WgXcQ';
const MICROS = '2026-11-03T12:00:00.123456Z';

const raw = (text: string) => Buffer.from(text, 'utf8').toString('base64url');

describe('search-cursor.util', () => {
  it('should round-trip a cursor with microsecond precision', () => {
    for (const tier of [0, 1] as const) {
      const cursor = { tier, published_at: MICROS, public_id: PUBLIC_ID };

      expect(decodeSearchCursor(encodeSearchCursor(cursor))).toEqual(cursor);
    }
  });

  it('should reject a catalog cursor', () => {
    const catalog = encodeCursor({
      published_at: MICROS,
      public_id: PUBLIC_ID,
    });

    expect(() => decodeSearchCursor(catalog)).toThrow(
      InvalidPaginationCursorException,
    );
  });

  it.each(['2', '-1', 'x', ''])('should reject tier %p', (tier) => {
    expect(() =>
      decodeSearchCursor(raw(`${tier}|${MICROS}|${PUBLIC_ID}`)),
    ).toThrow(InvalidPaginationCursorException);
  });

  it('should reject an invalid instant or public_id', () => {
    for (const text of [
      `0|2026-13-01T00:00:00.000Z|${PUBLIC_ID}`,
      `0|not-a-date|${PUBLIC_ID}`,
      `0|${MICROS}|short`,
      `0|${MICROS}|${PUBLIC_ID}|extra`,
    ]) {
      expect(() => decodeSearchCursor(raw(text))).toThrow(
        InvalidPaginationCursorException,
      );
    }
  });

  it('should reject characters outside base64url', () => {
    expect(() => decodeSearchCursor('abc+/=')).toThrow(
      InvalidPaginationCursorException,
    );
  });

  it('should carry the VALIDATION_ERROR code and message', () => {
    let error: unknown;
    try {
      decodeSearchCursor('abc+');
    } catch (caught) {
      error = caught;
    }

    expect(error).toMatchObject({
      errorCode: 'VALIDATION_ERROR',
      message: 'Pagination cursor is invalid',
    });
  });
});
