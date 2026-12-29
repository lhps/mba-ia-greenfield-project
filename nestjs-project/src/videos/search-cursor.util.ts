import { InvalidPaginationCursorException } from '../common/exceptions/domain.exception';
import { isValidUtcInstant } from './pagination-cursor.util';
import { isPublicId } from './public-id.util';

/** Search match tier: `0` = title matched, `1` = only the channel matched (phase-07 TD-05). */
export type SearchTier = 0 | 1;

/** Keyset position of search results: last row's `(tier, published_at, public_id)`. */
export interface SearchCursor {
  tier: SearchTier;
  /** UTC ISO-8601 instant with millisecond or microsecond precision (as stored). */
  published_at: string;
  public_id: string;
}

const SEPARATOR = '|';
const BASE64URL_PATTERN = /^[A-Za-z0-9_-]+$/;
const TIERS: Record<string, SearchTier> = { '0': 0, '1': 1 };

/** Opaque base64url of `tier|published_at|public_id` — distinct from the catalog cursor. */
export function encodeSearchCursor(cursor: SearchCursor): string {
  return Buffer.from(
    [cursor.tier, cursor.published_at, cursor.public_id].join(SEPARATOR),
    'utf8',
  ).toString('base64url');
}

/** Decodes a client-supplied search cursor; anything else (catalog cursors included) → `VALIDATION_ERROR`. */
export function decodeSearchCursor(raw: string): SearchCursor {
  if (!BASE64URL_PATTERN.test(raw)) {
    throw new InvalidPaginationCursorException();
  }
  const parts = Buffer.from(raw, 'base64url').toString('utf8').split(SEPARATOR);
  if (parts.length !== 3) throw new InvalidPaginationCursorException();

  const [rawTier, publishedAt, publicId] = parts;
  const tier = TIERS[rawTier];
  if (
    tier === undefined ||
    !isValidUtcInstant(publishedAt) ||
    !isPublicId(publicId)
  ) {
    throw new InvalidPaginationCursorException();
  }
  return { tier, published_at: publishedAt, public_id: publicId };
}
