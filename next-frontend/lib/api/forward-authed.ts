import "server-only";

import { NextResponse } from "next/server";

import type { ApiErrorEnvelope } from "@/lib/api/contracts";
import { sessionAuthHeader } from "@/lib/api/forwarding";
import { withRefresh } from "@/lib/auth/refresh";
import { getSession } from "@/lib/auth/session";

// The `{ data, error, response }` result of an `upstream` (openapi-fetch) call.
export interface UpstreamResult<T> {
  data?: T;
  error?: unknown;
  response: Response;
}

// Performs the upstream call with the auth headers for the current attempt.
export type UpstreamCall<T> = (headers: Record<string, string>) => Promise<UpstreamResult<T>>;

// Upstream result → BFF response with the upstream status. Error bodies (domain envelope,
// throttler body) pass through as received; empty bodies (204, bodiless errors) stay empty.
function toNextResponse<T>({ data, error, response }: UpstreamResult<T>): Response {
  const { status } = response;
  const body = response.ok ? data : error;
  if (body === undefined) return new NextResponse(null, { status });
  return NextResponse.json(body, { status });
}

// Bearer + refresh-on-401 + single replay (per phase-02-auth-frontend/TD-03). The session is
// re-read on every attempt so the replay after a refresh carries the new token. Returns the
// upstream result, or the 401 envelope `withRefresh` produced when the refresh failed.
async function callWithRefresh<T>(call: UpstreamCall<T>): Promise<UpstreamResult<T> | Response> {
  let result: UpstreamResult<T> | undefined;
  const response = await withRefresh(async () => {
    const session = await getSession();
    result = await call(sessionAuthHeader(session));
    return result.response;
  });

  if (!result || response !== result.response) return response;
  return result;
}

// Authenticated social writes/reads (per phase-06-social-interactions-frontend/TD-05):
// no logged-in session → local 401 without touching the upstream.
export async function forwardAuthed<T>(call: UpstreamCall<T>): Promise<Response> {
  const session = await getSession();
  if (!session.isLoggedIn) {
    return NextResponse.json<ApiErrorEnvelope>(
      { statusCode: 401, error: "UNAUTHORIZED", message: "Login required", code: null },
      { status: 401 }
    );
  }

  const outcome = await callWithRefresh(call);
  return outcome instanceof Response ? outcome : toNextResponse(outcome);
}

// Optional-auth reads (comment roots/replies): bearer only when logged in so the upstream
// fills viewer state; never a local 401. When the refresh fails the session is gone, so the
// read is replayed anonymously instead of surfacing a 401.
export async function forwardOptionalAuth<T>(call: UpstreamCall<T>): Promise<Response> {
  const session = await getSession();
  if (!session.isLoggedIn) return toNextResponse(await call({}));

  const outcome = await callWithRefresh(call);
  if (outcome instanceof Response) return toNextResponse(await call({}));
  return toNextResponse(outcome);
}

// Anonymous reads (public catalog / search): no bearer, no refresh; status and body pass through.
export async function forwardPublic<T>(call: UpstreamCall<T>): Promise<Response> {
  return toNextResponse(await call({}));
}
