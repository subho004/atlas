import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, it, expect, vi } from "vitest";
import { patch } from "../store";
import { RideControls } from "./ride-controls";

afterEach(() => {
  patch({ ride: undefined });
});
it("offers boarding near traffic and releases a held brake on unmount", async () => {
  const user = userEvent.setup();
  const ride = {
    available: true,
    riding: false,
    enter: vi.fn(),
    exit: vi.fn(),
    brake: vi.fn(),
    release: vi.fn(),
  };
  patch({ ride });
  const ui = render(<RideControls />);
  await user.click(screen.getByRole("button", { name: "Enter vehicle" }));
  expect(ride.enter).toHaveBeenCalledOnce();
  ui.unmount();
  patch({ ride: { ...ride, riding: true } });
  const active = render(<RideControls />);
  await user.click(screen.getByRole("button", { name: "Exit vehicle" }));
  expect(ride.exit).toHaveBeenCalledOnce();
  await user.tab();
  await user.keyboard("{Enter>}");
  expect(ride.brake).toHaveBeenLastCalledWith(true);
  active.unmount();
  expect(ride.brake).toHaveBeenLastCalledWith(false);
});
