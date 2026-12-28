import { describe, expect, it } from "vitest"

import { initials } from "../initials"

describe("initials", () => {
  it("takes the first letter of up to two words", () => {
    expect(initials("code master academy")).toBe("CM")
  })

  it("handles a single word and extra whitespace", () => {
    expect(initials("  lofi  ")).toBe("L")
  })

  it("returns an empty string for a blank name", () => {
    expect(initials("   ")).toBe("")
  })
})
