// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Spinner } from "../spinner";

describe("Spinner", () => {
  it("renders a status region named Loading by default", () => {
    render(<Spinner />);

    const spinner = screen.getByRole("status", { name: "Loading" });
    expect(spinner).toHaveAttribute("data-slot", "spinner");
    expect(spinner).toHaveAttribute("data-size", "md");
  });

  it("accepts a custom accessible name", () => {
    render(<Spinner aria-label="Loading more videos" />);

    expect(
      screen.getByRole("status", { name: "Loading more videos" }),
    ).toBeInTheDocument();
  });

  it.each(["sm", "md", "lg"] as const)("exposes data-size=%s", (size) => {
    render(<Spinner size={size} />);

    expect(screen.getByRole("status")).toHaveAttribute("data-size", size);
  });
});
