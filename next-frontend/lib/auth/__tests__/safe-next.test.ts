import { describe, expect, it } from "vitest";

import { safeNext } from "@/lib/auth/safe-next";

describe("safeNext", () => {
  it.each(["/watch/abc", "/subscriptions", "/watch/abc?t=10#comments", "/"])(
    "accepts the same-origin relative path %s",
    (value) => {
      expect(safeNext(value)).toBe(value);
    }
  );

  it.each([
    ["a protocol-relative URL", "//evil.com"],
    ["an absolute URL", "https://evil.com"],
    ["a backslash host", "/\\evil.com"],
    ["a backslash later in the path", "/watch\\..\\evil"],
    ["a tab that browsers strip", "/\t/evil.com"],
    ["a newline", "/\n/evil.com"],
    ["a javascript: URL", "javascript:alert(1)"],
    ["a path without a leading slash", "watch/abc"],
    ["an empty string", ""],
  ])("rejects %s", (_label, value) => {
    expect(safeNext(value)).toBeNull();
  });

  it.each([
    ["undefined", undefined],
    ["null", null],
    ["a repeated param", ["/watch/abc", "/other"]],
  ])("rejects %s", (_label, value) => {
    expect(safeNext(value)).toBeNull();
  });
});
