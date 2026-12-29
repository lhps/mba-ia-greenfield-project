// @vitest-environment jsdom
import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useInfiniteScroll } from "@/hooks/use-infinite-scroll";

// Minimal IntersectionObserver stub: tests fire intersections on the live instances by hand.
class FakeObserver {
  static instances: FakeObserver[] = [];
  readonly targets = new Set<Element>();
  disconnected = false;
  constructor(
    private readonly callback: IntersectionObserverCallback,
    readonly options?: IntersectionObserverInit
  ) {
    FakeObserver.instances.push(this);
  }
  observe(target: Element) {
    this.targets.add(target);
  }
  unobserve(target: Element) {
    this.targets.delete(target);
  }
  disconnect() {
    this.disconnected = true;
    this.targets.clear();
  }
  takeRecords() {
    return [];
  }
  fire(isIntersecting: boolean) {
    const entries = [...this.targets].map(
      (target) => ({ isIntersecting, target }) as IntersectionObserverEntry
    );
    this.callback(entries, this as unknown as IntersectionObserver);
  }
}

const live = () => FakeObserver.instances.filter((o) => !o.disconnected && o.targets.size > 0);

type State = { hasMore: boolean; pending: boolean; failed: boolean };

function Sentinel({ state, loadMore }: { state: State; loadMore: () => void }) {
  const ref = useInfiniteScroll({ ...state, loadMore });
  return <div ref={ref} data-testid="sentinel" />;
}

const ready: State = { hasMore: true, pending: false, failed: false };

beforeEach(() => {
  FakeObserver.instances = [];
  vi.stubGlobal("IntersectionObserver", FakeObserver);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("useInfiniteScroll", () => {
  it("calls loadMore when the sentinel intersects", () => {
    const loadMore = vi.fn();
    render(<Sentinel state={ready} loadMore={loadMore} />);

    expect(live()).toHaveLength(1);
    expect(live()[0].options?.rootMargin).toBeTruthy();
    act(() => live()[0].fire(true));

    expect(loadMore).toHaveBeenCalledTimes(1);
  });

  it("does not call loadMore for a non-intersecting entry", () => {
    const loadMore = vi.fn();
    render(<Sentinel state={ready} loadMore={loadMore} />);

    act(() => live()[0].fire(false));

    expect(loadMore).not.toHaveBeenCalled();
  });

  it.each([
    ["a request is pending", { ...ready, pending: true }],
    ["the last attempt failed", { ...ready, failed: true }],
    ["there are no more pages", { ...ready, hasMore: false }],
  ])("does not observe while %s", (_label, state) => {
    const loadMore = vi.fn();
    render(<Sentinel state={state} loadMore={loadMore} />);

    expect(live()).toHaveLength(0);
    expect(loadMore).not.toHaveBeenCalled();
  });

  it("disconnects when the list ends and re-arms only while more pages exist", () => {
    const loadMore = vi.fn();
    const { rerender } = render(<Sentinel state={ready} loadMore={loadMore} />);
    const first = live()[0];

    rerender(<Sentinel state={{ ...ready, pending: true }} loadMore={loadMore} />);
    expect(first.disconnected).toBe(true);
    expect(live()).toHaveLength(0);

    rerender(<Sentinel state={ready} loadMore={loadMore} />);
    expect(live()).toHaveLength(1);

    rerender(<Sentinel state={{ ...ready, hasMore: false }} loadMore={loadMore} />);
    expect(live()).toHaveLength(0);
  });

  it("disconnects the observer on unmount", () => {
    const { unmount } = render(<Sentinel state={ready} loadMore={vi.fn()} />);
    const observer = live()[0];

    unmount();

    expect(observer.disconnected).toBe(true);
  });
});
