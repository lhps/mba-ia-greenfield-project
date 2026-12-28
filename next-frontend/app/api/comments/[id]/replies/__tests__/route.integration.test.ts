import { http, HttpResponse } from "msw";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import type { CommentPage } from "@/lib/api/contracts";
import {
  buildComment,
  MISSING_COMMENT_ID,
  OTHER_ROOT_WITH_REPLIES_ID,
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
let GET: (request: Request, context: RouteContext) => Promise<Response>;

// openapi-fetch binds fetch at client creation — load the route after MSW patched it.
beforeAll(async () => {
  ({ GET } = await import("@/app/api/comments/[id]/replies/route"));
});

const { setSession } = await import("@/lib/auth/session");
const { env } = await import("@/lib/env");

function replies(id: string, search = "") {
  const request = new Request(`http://localhost/api/comments/${id}/replies${search}`);
  return GET(request, { params: Promise.resolve({ id }) });
}

beforeEach(() => {
  cookieMap.clear();
});

describe("GET /api/comments/[id]/replies", () => {
  it("returns the replies of a root anonymously", async () => {
    const res = await replies(OTHER_ROOT_WITH_REPLIES_ID);

    expect(res.status).toBe(200);
    const page = (await res.json()) as CommentPage;
    expect(page.items).toHaveLength(2);
    expect(page.items.every((c) => c.parent_id === OTHER_ROOT_WITH_REPLIES_ID)).toBe(true);
    expect(page.next_cursor).toBeNull();
  });

  it("forwards cursor and limit and sends the bearer when logged in", async () => {
    await setSession({
      accessToken: "viewer-at",
      refreshToken: "viewer-rt",
      userId: "u2",
      email: "viewer@example.com",
      channelSlug: "viewer",
    });
    let authorization: string | null = null;
    let search = "";
    server.use(
      http.get(`${env.API_URL}/comments/:id/replies`, ({ request }) => {
        authorization = request.headers.get("authorization");
        search = new URL(request.url).search;
        return HttpResponse.json<CommentPage>({
          items: [buildComment({ parent_id: OTHER_ROOT_WITH_REPLIES_ID, my_reaction: "dislike" })],
          next_cursor: "cursor-replies-page-3",
        });
      })
    );

    const res = await replies(OTHER_ROOT_WITH_REPLIES_ID, "?cursor=cursor-replies-page-2&limit=10");

    expect(res.status).toBe(200);
    const page = (await res.json()) as CommentPage;
    expect(page.items[0].my_reaction).toBe("dislike");
    expect(page.next_cursor).toBe("cursor-replies-page-3");
    expect(authorization).toBe("Bearer viewer-at");
    const forwarded = new URLSearchParams(search);
    expect(forwarded.get("cursor")).toBe("cursor-replies-page-2");
    expect(forwarded.get("limit")).toBe("10");
  });

  it("passes 404 COMMENT_NOT_FOUND through", async () => {
    const res = await replies(MISSING_COMMENT_ID);

    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({ statusCode: 404, error: "COMMENT_NOT_FOUND" });
  });
});
