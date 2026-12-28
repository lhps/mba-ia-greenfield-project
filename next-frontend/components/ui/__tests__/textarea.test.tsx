// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi } from "vitest";

import { Textarea } from "../textarea";

describe("Textarea", () => {
  it("renders a textarea with data-slot=textarea", () => {
    render(<Textarea aria-label="Add a comment" />);
    const field = screen.getByRole("textbox", { name: "Add a comment" });
    expect(field.tagName).toBe("TEXTAREA");
    expect(field).toHaveAttribute("data-slot", "textarea");
  });

  it("calls onChange with the typed text", async () => {
    const onChange = vi.fn();
    render(<Textarea aria-label="Add a comment" onChange={onChange} />);
    await userEvent.type(screen.getByRole("textbox"), "hi");
    expect(onChange).toHaveBeenCalledTimes(2);
    expect(screen.getByRole("textbox")).toHaveValue("hi");
  });

  it("exposes the variant as data-variant (default and underline)", () => {
    render(
      <>
        <Textarea aria-label="Boxed" />
        <Textarea aria-label="Underline" variant="underline" />
      </>
    );
    expect(screen.getByRole("textbox", { name: "Boxed" })).toHaveAttribute("data-variant", "default");
    expect(screen.getByRole("textbox", { name: "Underline" })).toHaveAttribute("data-variant", "underline");
  });

  it("forwards aria-invalid", () => {
    render(<Textarea aria-label="Add a comment" aria-invalid />);
    expect(screen.getByRole("textbox")).toHaveAttribute("aria-invalid", "true");
  });

  it("ignores typing when disabled", async () => {
    const onChange = vi.fn();
    render(<Textarea aria-label="Add a comment" disabled onChange={onChange} />);
    const field = screen.getByRole("textbox");
    expect(field).toBeDisabled();
    await userEvent.type(field, "hi");
    expect(onChange).not.toHaveBeenCalled();
  });
});
