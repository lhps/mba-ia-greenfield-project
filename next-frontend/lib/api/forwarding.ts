import "server-only";

import type { SessionData } from "@/lib/auth/session";
import { env } from "@/lib/env";

// Optional bearer for upstream calls: present only for a logged-in session
// (per phase-02-auth-frontend/TD-02 — tokens live in the iron-session cookie).
export function sessionAuthHeader(
  session: Pick<SessionData, "isLoggedIn" | "accessToken">
): Record<string, string> {
  if (!session.isLoggedIn || !session.accessToken) return {};
  return { Authorization: `Bearer ${session.accessToken}` };
}

// The client address from X-Forwarded-For, trusting only the `trustedHops` proxies in
// front of Next. Each trusted proxy appends the address it saw, so the client is the
// `trustedHops`-th entry from the right; entries left of it may be client-forged. With 0
// trusted hops nothing is trustworthy: Next only fills the header from the socket when it
// is absent, so a route handler cannot tell Next's value from a forged one.
export function trustedClientAddress(
  forwardedFor: string | null,
  trustedHops: number
): string | null {
  if (trustedHops < 1 || !forwardedFor) return null;
  const entries = forwardedFor
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
  if (entries.length < trustedHops) return null;
  return entries[entries.length - trustedHops];
}

// User-Agent + X-Forwarded-For for the anonymous viewer key and per-client throttling: the
// API trusts exactly one hop and reads the last X-Forwarded-For entry (per
// phase-05-video-watch/TD-01 revision). The address is omitted when no trusted proxy supplied it.
// Shared by Route Handlers (request headers) and Server Components (`await headers()`), so
// both forward the visitor with the same trust rule (per phase-07-home-search-frontend/TD-05).
export function forwardingHeadersFrom(incoming: Headers): Record<string, string> {
  const headers: Record<string, string> = {};
  const userAgent = incoming.get("user-agent");
  if (userAgent) headers["User-Agent"] = userAgent;
  const address = trustedClientAddress(incoming.get("x-forwarded-for"), env.TRUSTED_PROXY_HOPS);
  if (address) headers["X-Forwarded-For"] = address;
  return headers;
}

export function clientForwardingHeaders(request: Request): Record<string, string> {
  return forwardingHeadersFrom(request.headers);
}

// Keyset pagination params of a BFF list route, forwarded upstream as received: `cursor`
// verbatim, `limit` as a number (a non-numeric value still reaches the API, which answers 400).
export function paginationQuery(request: Request): { cursor?: string; limit?: number } {
  const params = new URL(request.url).searchParams;
  const query: { cursor?: string; limit?: number } = {};
  const cursor = params.get("cursor");
  if (cursor) query.cursor = cursor;
  const limit = params.get("limit");
  if (limit) query.limit = Number(limit);
  return query;
}
