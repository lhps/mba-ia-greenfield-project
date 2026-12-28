import { describe, expect, it } from "vitest";

import { loginHref } from "@/lib/auth/login-href";
import { safeNext } from "@/lib/auth/safe-next";

describe("loginHref", () => {
  it("encodes the current path as the next param", () => {
    expect(loginHref("/watch/abc")).toBe("/login?next=%2Fwatch%2Fabc");
  });

  it("keeps the search of the current path inside next", () => {
    const href = loginHref("/watch/abc?t=10&list=x");
    const next = new URL(href, "http://localhost").searchParams.get("next");

    expect(next).toBe("/watch/abc?t=10&list=x");
    expect(safeNext(next)).toBe("/watch/abc?t=10&list=x");
  });
});
