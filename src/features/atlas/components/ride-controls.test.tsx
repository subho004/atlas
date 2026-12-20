import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, it, expect, vi } from "vitest";
import { patch, useAtlas } from "../store";
import { RideControls } from "./ride-controls";

afterEach(() => {
  patch({ ride: undefined, panel: null });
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

it("offers the auto alongside a nearer car and shows a cancellable stop", async () => {
  const user = userEvent.setup();
  const ride = {
    available: true,
    riding: false,
    vehicle: "car" as const,
    enter: vi.fn(),
    enterAuto: vi.fn(),
    exit: vi.fn(),
    brake: vi.fn(),
    release: vi.fn(),
  };
  patch({ ride });
  const ui = render(<RideControls />);
  await user.click(screen.getByRole("button", { name: "Enter auto" }));
  expect(ride.enterAuto).toHaveBeenCalledOnce();
  expect(ride.enter).not.toHaveBeenCalled();
  ui.unmount();
  const cancelRoute = vi.fn();
  patch({
    ride: {
      ...ride,
      riding: true,
      vehicle: "auto",
      routeTo: vi.fn(),
      cancelRoute,
      destination: {
        name: "Café",
        x: 1,
        y: 2,
        offset: 20,
        remaining: 0,
        line: [[1, 22]],
        arrived: true,
      },
    },
  });
  render(<RideControls />);
  expect(screen.getByText("Arrived · ~20 m walk")).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Cancel route" }));
  expect(cancelRoute).toHaveBeenCalledOnce();
});

it("hails without nearby traffic, reports a failure, and opens Places after boarding", async () => {
  const user = userEvent.setup();
  const ride = {
    available: false,
    riding: false,
    enter: vi.fn(),
    exit: vi.fn(),
    release: vi.fn(),
    brake: vi.fn(),
    enterAuto: vi.fn(),
  };
  ride.enterAuto
    .mockResolvedValueOnce("No road nearby")
    .mockImplementationOnce(async () => {
      patch({ ride: { ...ride, riding: true, vehicle: "auto" } });
    });
  patch({ ride });
  render(<RideControls />);
  expect(screen.queryByRole("button", { name: "Enter vehicle" })).toBeNull();
  await user.click(screen.getByRole("button", { name: "Hail auto" }));
  expect(screen.getByRole("alert")).toHaveTextContent("No road nearby");
  await user.click(screen.getByRole("button", { name: "Hail auto" }));
  expect(useAtlas.getState().panel).toBe("Places");
});
