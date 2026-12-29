// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";

import { buildPublicVideo } from "@/mocks/factories/videos";

import { VideoGrid } from "../video-grid";

const videos = [
  buildPublicVideo({ public_id: "grid000001", title: "First video" }),
  buildPublicVideo({ public_id: "grid000002", title: "Second video" }),
];

describe("VideoGrid", () => {
  it("renders one grid card per item linking to its watch page", () => {
    render(<VideoGrid items={videos} emptyMessage="No videos yet" />);

    const links = screen.getAllByRole("link");
    expect(links).toHaveLength(2);
    expect(links[0]).toHaveAttribute("href", "/watch/grid000001");
    expect(links[0]).toHaveAttribute("data-variant", "grid");
    expect(links[1]).toHaveAttribute("href", "/watch/grid000002");
    expect(screen.getByText("Second video")).toBeInTheDocument();
    expect(screen.queryByText("No videos yet")).not.toBeInTheDocument();
  });

  it("shows the empty message and no cards when there are no items", () => {
    render(<VideoGrid items={[]} emptyMessage="No results" />);

    expect(screen.getByText("No results")).toBeInTheDocument();
    expect(screen.queryAllByRole("link")).toHaveLength(0);
  });

  it("renders the footer slot below the grid", () => {
    render(
      <VideoGrid
        items={videos}
        emptyMessage="No videos yet"
        footer={<button type="button">Show more</button>}
      />
    );

    expect(screen.getByRole("button", { name: "Show more" })).toBeInTheDocument();
  });
});
