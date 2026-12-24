// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";

import { SubscriptionFeed } from "../subscription-feed";

function item(n: number) {
  return {
    publicId: `video${n.toString().padStart(6, "0")}`,
    title: `Feed video ${n}`,
    thumbnailUrl: null,
    durationLabel: "4:56",
    metaLabel: "1.2K views • 2 days ago",
  };
}

describe("SubscriptionFeed", () => {
  it("renders one card per item in order", () => {
    render(<SubscriptionFeed items={[item(1), item(2), item(3)]} />);

    const links = screen.getAllByRole("link");
    expect(links).toHaveLength(3);
    expect(links[0]).toHaveAttribute("href", "/watch/video000001");
    expect(links[2]).toHaveAttribute("href", "/watch/video000003");
  });

  it("shows the empty state without items", () => {
    render(<SubscriptionFeed items={[]} />);

    expect(screen.getByText("No videos yet")).toBeInTheDocument();
    expect(screen.queryAllByRole("link")).toHaveLength(0);
  });

  it("renders the footer slot", () => {
    render(<SubscriptionFeed items={[item(1)]} footer={<button type="button">Show more</button>} />);

    expect(screen.getByRole("button", { name: "Show more" })).toBeInTheDocument();
  });
});
