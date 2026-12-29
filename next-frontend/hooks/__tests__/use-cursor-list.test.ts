// @vitest-environment jsdom
import { act, renderHook, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";

import { useCursorList } from "@/hooks/use-cursor-list";
import type { ApiErrorEnvelope, PublicVideoPage } from "@/lib/api/contracts";
import {
  buildSearchPage,
  SEARCH_PAGE_2_CURSOR,
  SEARCH_TERM,
} from "@/mocks/factories/videos";
import { server } from "@/mocks/server";

const PAGE_1 = buildSearchPage(SEARCH_TERM, null);
const PAGE_2 = buildSearchPage(SEARCH_TERM, SEARCH_PAGE_2_CURSOR);

function renderList(onUnauthorized?: () => void) {
  return renderHook(() =>
    useCursorList({
      initial: PAGE_1,
      endpoint: "/api/videos/search",
      params: { q: SEARCH_TERM, limit: 24, category: undefined },
      onUnauthorized,
    })
  );
}

describe("useCursorList", () => {
  it("appends the next page requested with the cursor and the extra params", async () => {
    let seen: URLSearchParams | undefined;
    server.use(
      http.get("/api/videos/search", ({ request }) => {
        seen = new URL(request.url).searchParams;
        return HttpResponse.json<PublicVideoPage>(PAGE_2);
      })
    );
    const { result } = renderList();
    expect(result.current.hasMore).toBe(true);

    await act(() => result.current.loadMore());

    expect(result.current.items).toEqual([...PAGE_1.items, ...PAGE_2.items]);
    expect(result.current.hasMore).toBe(false);
    expect(result.current.pending).toBe(false);
    expect(seen?.get("cursor")).toBe(SEARCH_PAGE_2_CURSOR);
    expect(seen?.get("q")).toBe(SEARCH_TERM);
    expect(seen?.get("limit")).toBe("24");
    expect(seen?.has("category")).toBe(false);
  });

  it("ignores a call while a request is in flight", async () => {
    let calls = 0;
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    server.use(
      http.get("/api/videos/search", async () => {
        calls++;
        await gate;
        return HttpResponse.json<PublicVideoPage>(PAGE_2);
      })
    );
    const { result } = renderList();

    let first!: Promise<void>;
    act(() => {
      first = result.current.loadMore();
      void result.current.loadMore();
    });
    await waitFor(() => expect(result.current.pending).toBe(true));
    release();
    await act(() => first);

    expect(calls).toBe(1);
    expect(result.current.items).toHaveLength(PAGE_1.items.length + PAGE_2.items.length);
  });

  it("makes no request once there is no next cursor", async () => {
    let calls = 0;
    server.use(
      http.get("/api/videos/search", () => {
        calls++;
        return HttpResponse.json<PublicVideoPage>({ items: [], next_cursor: null });
      })
    );
    const { result } = renderHook(() =>
      useCursorList({ initial: PAGE_2, endpoint: "/api/videos/search" })
    );

    await act(() => result.current.loadMore());

    expect(calls).toBe(0);
    expect(result.current.hasMore).toBe(false);
  });

  it("keeps the loaded items and marks failed when the next page fails", async () => {
    server.use(
      http.get("/api/videos/search", () =>
        HttpResponse.json<ApiErrorEnvelope>(
          { statusCode: 500, error: "INTERNAL_SERVER_ERROR", message: "boom", code: null },
          { status: 500 }
        )
      )
    );
    const { result } = renderList();

    await act(() => result.current.loadMore());

    expect(result.current.failed).toBe(true);
    expect(result.current.items).toEqual(PAGE_1.items);
    expect(result.current.hasMore).toBe(true);
  });

  it("calls onUnauthorized instead of failing on UNAUTHORIZED", async () => {
    const onUnauthorized = vi.fn();
    server.use(
      http.get("/api/videos/search", () =>
        HttpResponse.json<ApiErrorEnvelope>(
          { statusCode: 401, error: "UNAUTHORIZED", message: "expired", code: null },
          { status: 401 }
        )
      )
    );
    const { result } = renderList(onUnauthorized);

    await act(() => result.current.loadMore());

    expect(onUnauthorized).toHaveBeenCalledTimes(1);
    expect(result.current.failed).toBe(false);
  });
});
