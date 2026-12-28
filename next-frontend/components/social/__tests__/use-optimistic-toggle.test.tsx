// @vitest-environment jsdom
import { act, renderHook, waitFor } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import { useOptimisticToggle } from "@/components/social/use-optimistic-toggle"
import type { ReactionState } from "@/lib/api/contracts"

const INITIAL: ReactionState = { like_count: 10, my_reaction: null }

// A BFF answer the test releases by hand, so the in-flight state is observable.
function deferredResponse() {
  let resolve!: (res: Response) => void
  let reject!: (error: Error) => void
  const promise = new Promise<Response>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { send: () => promise, resolve, reject }
}

const jsonResponse = (body: ReactionState, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  })

function setup() {
  const onError = vi.fn()
  const hook = renderHook(() => useOptimisticToggle<ReactionState>(INITIAL, { onError }))
  return { ...hook, onError }
}

describe("useOptimisticToggle", () => {
  it("shows the optimistic value before the response and the server body after a 200", async () => {
    const { result } = setup()
    const reply = deferredResponse()

    act(() => result.current.toggle({ like_count: 11, my_reaction: "like" }, reply.send))
    expect(result.current.shown).toEqual({ like_count: 11, my_reaction: "like" })

    // Server disagrees with the guess (someone else liked meanwhile) — the server wins.
    await act(async () => reply.resolve(jsonResponse({ like_count: 42, my_reaction: "like" })))

    await waitFor(() =>
      expect(result.current.shown).toEqual({ like_count: 42, my_reaction: "like" })
    )
  })

  it("reverts to the confirmed value and calls onError on a non-2xx answer", async () => {
    const { result, onError } = setup()
    const reply = deferredResponse()
    const failure = new Response(null, { status: 409 })

    act(() => result.current.toggle({ like_count: 11, my_reaction: "like" }, reply.send))
    expect(result.current.shown.my_reaction).toBe("like")

    await act(async () => reply.resolve(failure))

    await waitFor(() => expect(result.current.shown).toEqual(INITIAL))
    expect(onError).toHaveBeenCalledWith(failure)
  })

  it("reverts and calls onError with null when the request fails at the network", async () => {
    const { result, onError } = setup()
    const reply = deferredResponse()

    act(() => result.current.toggle({ like_count: 11, my_reaction: "like" }, reply.send))
    await act(async () => reply.reject(new TypeError("Failed to fetch")))

    await waitFor(() => expect(result.current.shown).toEqual(INITIAL))
    expect(onError).toHaveBeenCalledWith(null)
  })

  it("ignores a second click while the first request is in flight", async () => {
    const { result, onError } = setup()
    const first = deferredResponse()
    const second = vi.fn(() => Promise.resolve(jsonResponse({ like_count: 10, my_reaction: null })))

    act(() => result.current.toggle({ like_count: 11, my_reaction: "like" }, first.send))
    act(() => result.current.toggle({ like_count: 10, my_reaction: null }, second))
    expect(second).not.toHaveBeenCalled()
    expect(result.current.shown).toEqual({ like_count: 11, my_reaction: "like" })

    await act(async () => first.resolve(jsonResponse({ like_count: 11, my_reaction: "like" })))
    await waitFor(() =>
      expect(result.current.shown).toEqual({ like_count: 11, my_reaction: "like" })
    )
    expect(onError).not.toHaveBeenCalled()
  })

  it("accepts a new click once the previous request has settled", async () => {
    const { result } = setup()
    const first = deferredResponse()
    const second = deferredResponse()

    act(() => result.current.toggle({ like_count: 11, my_reaction: "like" }, first.send))
    await act(async () => first.resolve(jsonResponse({ like_count: 11, my_reaction: "like" })))
    await waitFor(() => expect(result.current.shown.my_reaction).toBe("like"))

    act(() => result.current.toggle({ like_count: 10, my_reaction: null }, second.send))
    expect(result.current.shown).toEqual({ like_count: 10, my_reaction: null })
    await act(async () => second.resolve(jsonResponse({ like_count: 10, my_reaction: null })))
    await waitFor(() => expect(result.current.shown).toEqual({ like_count: 10, my_reaction: null }))
  })
})
