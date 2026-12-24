import { http } from "msw";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import {
  FIXTURE_COMMENT_AUTHOR,
  MISSING_COMMENT_ID,
  OTHER_ROOT_WITH_REPLIES_ID,
  OWN_ROOT_NO_REPLIES_ID,
} from "@/mocks/factories/comments";
import { server } from "@/mocks/server";

// Shared cookie store for the session mock — same pattern as session.test.ts.
const cookieMap = new Map<string, string>();

vi.mock("next/headers", () => ({
  cookies: vi.fn().mockResolvedValue({
    get: (name: string) =>
      cookieMap.has(name) ? { name, value: cookieMap.get(name)! } : undefined,
    set: (name: string, value: string) => {
      cookieMap.set(name, value);
    },
    delete: (name: string) => {
      cookieMap.delete(name);
    },
  }),
}));

type RouteContext = { params: Promise<{ id: string }> };
let DELETE: (request: Request, context: RouteContext) => Promise<Response>;

// openapi-fetch binds fetch at client creation — load the route after MSW patched it.
beforeAll(async () => {
  ({ DELETE } = await import("@/app/api/comments/[id]/route"));
});

const { setSession } = await import("@/lib/auth/session");
const { env } = await import("@/lib/env");

function remove(id: string) {
  const request = new Request(`http://localhost/api/comments/${id}`, { method: "DELETE" });
  return DELETE(request, { params: Promise.resolve({ id }) });
}

async function loginAsAuthor() {
  await setSession({
    accessToken: "author-at",
    refreshToken: "author-rt",
    userId: "u1",
    email: "owner@example.com",
    channelSlug: FIXTURE_COMMENT_AUTHOR.nickname,
  });
}

beforeEach(() => {
  cookieMap.clear();
});

describe("DELETE /api/comments/[id]", () => {
  it("deletes the author's comment with the bearer and answers an empty 204", async () => {
    await loginAsAuthor();
    let authorization: string | null = null;
    server.use(
      http.delete(`${env.API_URL}/comments/:id`, ({ request }) => {
        authorization = request.headers.get("authorization");
        return undefined; // fall through to the shared fixture handler
      })
    );

    const res = await remove(OWN_ROOT_NO_REPLIES_ID);

    expect(res.status).toBe(204);
    expect(await res.text()).toBe("");
    expect(authorization).toBe("Bearer author-at");
  });

  it("returns 401 UNAUTHORIZED without a session and never calls upstream", async () => {
    let upstreamCalls = 0;
    server.use(
      http.delete(`${env.API_URL}/comments/:id`, () => {
        upstreamCalls++;
        return undefined;
      })
    );

    const res = await remove(OWN_ROOT_NO_REPLIES_ID);

    expect(res.status).toBe(401);
    expect(await res.json()).toMatchObject({ statusCode: 401, error: "UNAUTHORIZED" });
    expect(upstreamCalls).toBe(0);
  });

  it("passes 403 COMMENT_ACCESS_DENIED for another author's comment through", async () => {
    await loginAsAuthor();

    const res = await remove(OTHER_ROOT_WITH_REPLIES_ID);

    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ statusCode: 403, error: "COMMENT_ACCESS_DENIED" });
  });

  it("passes 404 COMMENT_NOT_FOUND through", async () => {
    await loginAsAuthor();

    const res = await remove(MISSING_COMMENT_ID);

    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({ statusCode: 404, error: "COMMENT_NOT_FOUND" });
  });
});
