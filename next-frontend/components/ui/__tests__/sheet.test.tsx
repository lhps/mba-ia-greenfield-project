// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect } from "vitest";

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "../sheet";

function MenuSheet({
  side,
}: {
  side?: "top" | "right" | "bottom" | "left";
}) {
  return (
    <Sheet>
      <SheetTrigger>Open menu</SheetTrigger>
      <SheetContent side={side}>
        <SheetHeader>
          <SheetTitle>Menu</SheetTitle>
          <SheetDescription>Navigate the site.</SheetDescription>
        </SheetHeader>
        <a href="/">Home</a>
      </SheetContent>
    </Sheet>
  );
}

describe("Sheet", () => {
  it("is closed until the trigger is clicked", async () => {
    render(<MenuSheet />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Open menu" }));

    const sheet = screen.getByRole("dialog", { name: "Menu" });
    expect(sheet).toHaveAttribute("data-slot", "sheet-content");
    expect(sheet).toHaveAccessibleDescription("Navigate the site.");
  });

  it("traps focus in the panel and returns it to the trigger on close", async () => {
    const user = userEvent.setup();
    render(<MenuSheet />);
    const trigger = screen.getByRole("button", { name: "Open menu" });
    await user.click(trigger);

    const sheet = screen.getByRole("dialog");
    expect(sheet).toContainElement(document.activeElement as HTMLElement);

    // Tab cycles through the panel's focusables without escaping it.
    await user.tab();
    expect(sheet).toContainElement(document.activeElement as HTMLElement);
    await user.tab();
    expect(sheet).toContainElement(document.activeElement as HTMLElement);

    await user.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it("closes on Escape", async () => {
    render(<MenuSheet />);
    await userEvent.click(screen.getByRole("button", { name: "Open menu" }));
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("closes when the overlay is clicked", async () => {
    // Radix sets `pointer-events: none` on <body> while a modal is open;
    // the overlay is the click target that dismisses it.
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    render(<MenuSheet />);
    await user.click(screen.getByRole("button", { name: "Open menu" }));

    const overlay = document.querySelector('[data-slot="sheet-overlay"]');
    expect(overlay).not.toBeNull();
    await user.click(overlay as HTMLElement);

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("defaults to the right side and reflects the side prop as data-side", async () => {
    const { unmount } = render(<MenuSheet />);
    await userEvent.click(screen.getByRole("button", { name: "Open menu" }));
    expect(screen.getByRole("dialog")).toHaveAttribute("data-side", "right");
    unmount();

    render(<MenuSheet side="left" />);
    await userEvent.click(screen.getByRole("button", { name: "Open menu" }));
    expect(screen.getByRole("dialog")).toHaveAttribute("data-side", "left");
  });
});
