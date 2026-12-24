// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi } from "vitest";

import { ReactionButtons } from "../reaction-buttons";

function renderButtons(props: Partial<React.ComponentProps<typeof ReactionButtons>> = {}) {
  const onLike = vi.fn();
  const onDislike = vi.fn();
  render(
    <ReactionButtons
      likeCount={1200}
      myReaction={null}
      onLike={onLike}
      onDislike={onDislike}
      {...props}
    />,
  );
  return { onLike, onDislike };
}

describe("ReactionButtons", () => {
  it("shows the compact like count and no dislike count", () => {
    renderButtons();

    expect(screen.getByRole("button", { name: "Like" })).toHaveTextContent("1.2K");
    expect(screen.getByRole("button", { name: "Dislike" })).toHaveTextContent("");
  });

  it.each([
    [null, "false", "false"],
    ["like", "true", "false"],
    ["dislike", "false", "true"],
  ] as const)("myReaction=%s marks aria-pressed", (myReaction, like, dislike) => {
    renderButtons({ myReaction });

    expect(screen.getByRole("button", { name: "Like" })).toHaveAttribute("aria-pressed", like);
    expect(screen.getByRole("button", { name: "Dislike" })).toHaveAttribute("aria-pressed", dislike);
  });

  it("calls the matching callback on click", async () => {
    const user = userEvent.setup();
    const { onLike, onDislike } = renderButtons();

    await user.click(screen.getByRole("button", { name: "Like" }));
    await user.click(screen.getByRole("button", { name: "Dislike" }));

    expect(onLike).toHaveBeenCalledOnce();
    expect(onDislike).toHaveBeenCalledOnce();
  });

  it("ignores clicks while disabled", async () => {
    const user = userEvent.setup();
    const { onLike } = renderButtons({ disabled: true });

    await user.click(screen.getByRole("button", { name: "Like" }));

    expect(onLike).not.toHaveBeenCalled();
  });

  it("exposes the size variant", () => {
    renderButtons({ size: "sm" });

    expect(screen.getByRole("group", { name: "Reactions" })).toHaveAttribute("data-size", "sm");
  });
});
