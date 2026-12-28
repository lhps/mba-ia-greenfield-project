// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";

import { SubscribedChannels } from "../subscribed-channels";

describe("SubscribedChannels", () => {
  it("renders one link per channel to its channel page", () => {
    render(
      <SubscribedChannels
        items={[
          { nickname: "other_channel", name: "Other Channel" },
          { nickname: "pixel_point", name: "Pixel Point" },
        ]}
      />,
    );

    const links = screen.getAllByRole("link");
    expect(links).toHaveLength(2);
    expect(screen.getByRole("link", { name: /Other Channel/ })).toHaveAttribute(
      "href",
      "/channels/other_channel",
    );
    expect(screen.getByRole("link", { name: /Pixel Point/ })).toHaveAttribute(
      "href",
      "/channels/pixel_point",
    );
  });

  it("shows the empty state without items", () => {
    render(<SubscribedChannels items={[]} />);

    expect(screen.getByText("You're not subscribed to any channel yet")).toBeInTheDocument();
    expect(screen.queryAllByRole("link")).toHaveLength(0);
  });

  it("renders the footer slot", () => {
    render(<SubscribedChannels items={[]} footer={<button type="button">Show more channels</button>} />);

    expect(screen.getByRole("button", { name: "Show more channels" })).toBeInTheDocument();
  });
});
