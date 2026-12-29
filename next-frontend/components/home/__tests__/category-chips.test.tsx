// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";

import { CategoryChips } from "../category-chips";

const categories = [
  { slug: "jogos", name: "Jogos" },
  { slug: "musica", name: "Música" },
];

describe("CategoryChips", () => {
  it("links All to / and each category to /?category={slug}", () => {
    render(<CategoryChips categories={categories} />);

    expect(screen.getByRole("link", { name: "All" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("link", { name: "Jogos" })).toHaveAttribute(
      "href",
      "/?category=jogos"
    );
    expect(screen.getByRole("link", { name: "Música" })).toHaveAttribute(
      "href",
      "/?category=musica"
    );
  });

  it("marks only All as current when no category is active", () => {
    render(<CategoryChips categories={categories} />);

    expect(screen.getByRole("link", { name: "All" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Jogos" })).not.toHaveAttribute("aria-current");
    expect(screen.getByRole("link", { name: "Música" })).not.toHaveAttribute("aria-current");
  });

  it("marks only the active category as current", () => {
    render(<CategoryChips categories={categories} activeSlug="musica" />);

    expect(screen.getByRole("link", { name: "Música" })).toHaveAttribute(
      "aria-current",
      "page"
    );
    expect(screen.getByRole("link", { name: "All" })).not.toHaveAttribute("aria-current");
    expect(screen.getByRole("link", { name: "Jogos" })).not.toHaveAttribute("aria-current");
  });
});
