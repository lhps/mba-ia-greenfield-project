import { afterEach, describe, expect, it, vi } from "vitest";

// Trusted proxy hops, switchable per test; 0 (the env default) unless a test raises it.
const proxy = vi.hoisted(() => ({ trustedHops: 0 }));
vi.mock("@/lib/env", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/env")>();
  return {
    env: new Proxy(actual.env, {
      get: (target, key, receiver) =>
        key === "TRUSTED_PROXY_HOPS" ? proxy.trustedHops : Reflect.get(target, key, receiver),
    }),
  };
});

import {
  clientForwardingHeaders,
  forwardingHeadersFrom,
  paginationQuery,
  sessionAuthHeader,
  trustedClientAddress,
} from "../forwarding";

function request(headers: Record<string, string>) {
  return new Request("http://localhost/api/videos/abcDEF12345/views", {
    method: "POST",
    headers,
  });
}

describe("sessionAuthHeader", () => {
  it("returns a bearer header for a logged-in session", () => {
    expect(sessionAuthHeader({ isLoggedIn: true, accessToken: "token-1" })).toEqual({
      Authorization: "Bearer token-1",
    });
  });

  it("returns no header for an anonymous session", () => {
    expect(sessionAuthHeader({ isLoggedIn: false, accessToken: "" })).toEqual({});
  });

  it("returns no header when the session has no access token", () => {
    expect(sessionAuthHeader({ isLoggedIn: true, accessToken: "" })).toEqual({});
  });
});

describe("clientForwardingHeaders (TRUSTED_PROXY_HOPS 0)", () => {
  it("copies the user agent", () => {
    expect(clientForwardingHeaders(request({ "user-agent": "UA-1" }))).toEqual({
      "User-Agent": "UA-1",
    });
  });

  it("ignores a client-supplied x-forwarded-for, single or multi entry", () => {
    expect(
      clientForwardingHeaders(request({ "x-forwarded-for": "203.0.113.7" }))
    ).not.toHaveProperty("X-Forwarded-For");
    expect(
      clientForwardingHeaders(request({ "x-forwarded-for": "6.6.6.6, 203.0.113.7" }))
    ).not.toHaveProperty("X-Forwarded-For");
  });

  it("ignores a client-supplied x-real-ip", () => {
    expect(clientForwardingHeaders(request({ "x-real-ip": "203.0.113.9" }))).toEqual({});
  });

  it("omits headers it has no source for", () => {
    expect(clientForwardingHeaders(request({}))).toEqual({});
  });
});

describe("trustedClientAddress", () => {
  it("trusts nothing with 0 hops", () => {
    expect(trustedClientAddress("203.0.113.7", 0)).toBeNull();
  });

  it("takes the last entry with 1 hop, ignoring forged entries before it", () => {
    expect(trustedClientAddress("6.6.6.6, 10.0.0.1 , 203.0.113.7", 1)).toBe("203.0.113.7");
  });

  it("takes the Nth entry from the right with N hops", () => {
    expect(trustedClientAddress("6.6.6.6, 203.0.113.7, 10.0.0.2", 2)).toBe("203.0.113.7");
    expect(trustedClientAddress("6.6.6.6, 203.0.113.7, 10.0.0.2, 10.0.0.3", 3)).toBe(
      "203.0.113.7"
    );
  });

  it("returns null when there are fewer entries than trusted hops", () => {
    expect(trustedClientAddress("203.0.113.7", 2)).toBeNull();
  });

  it("returns null for an absent or blank header", () => {
    expect(trustedClientAddress(null, 1)).toBeNull();
    expect(trustedClientAddress(" , ", 1)).toBeNull();
  });
});

describe("paginationQuery", () => {
  const list = (search: string) =>
    paginationQuery(new Request(`http://localhost/api/videos/abcDEF12345/comments${search}`));

  it("forwards cursor verbatim and limit as a number", () => {
    expect(list("?cursor=abc%3D%3D&limit=5")).toEqual({ cursor: "abc==", limit: 5 });
  });

  it("omits absent or empty params", () => {
    expect(list("")).toEqual({});
    expect(list("?cursor=&limit=")).toEqual({});
  });

  it("keeps a non-numeric limit as NaN so the API rejects it", () => {
    expect(list("?limit=abc").limit).toBeNaN();
  });
});

describe("forwardingHeadersFrom", () => {
  afterEach(() => {
    proxy.trustedHops = 0;
  });

  it("copies the user agent and drops X-Forwarded-For with 0 trusted hops", () => {
    const incoming = new Headers({ "user-agent": "UA-1", "x-forwarded-for": "203.0.113.7" });
    expect(forwardingHeadersFrom(incoming)).toEqual({ "User-Agent": "UA-1" });
  });

  it("forwards the trusted hop's entry with 1 trusted hop, ignoring forged ones", () => {
    proxy.trustedHops = 1;
    const incoming = new Headers({
      "user-agent": "UA-1",
      "x-forwarded-for": "6.6.6.6, 203.0.113.7",
    });
    expect(forwardingHeadersFrom(incoming)).toEqual({
      "User-Agent": "UA-1",
      "X-Forwarded-For": "203.0.113.7",
    });
  });

  it("gives clientForwardingHeaders the same result for the request's headers", () => {
    proxy.trustedHops = 1;
    const values = { "user-agent": "UA-2", "x-forwarded-for": "198.51.100.4" };
    expect(clientForwardingHeaders(request(values))).toEqual(
      forwardingHeadersFrom(new Headers(values))
    );
  });
});
