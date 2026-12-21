import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, it, expect, vi } from "vitest";
import { attachInput } from "../engine/navigation/input";
import { useAtlas } from "../store";
import { Instruments } from "./instruments";

afterEach(() => useAtlas.setState(useAtlas.getInitialState(), true));

it("keeps vehicle actions separate from the City Intelligence panel", () => {
  useAtlas.setState({
    walk: true,
    ride: {
      available: true,
      riding: false,
      enter: vi.fn(),
      enterAuto: vi.fn(),
      exit: vi.fn(),
      brake: vi.fn(),
      release: vi.fn(),
    },
  });
  render(<Instruments />);
  const ride = within(screen.getByRole("group", { name: "Vehicle controls" }));
  expect(ride.getByRole("button", { name: "Enter vehicle" })).toBeVisible();
  expect(ride.getByRole("button", { name: "Enter auto" })).toBeVisible();
  expect(
    screen.getByRole("button", { name: "City Intelligence" }),
  ).toBeVisible();
  expect(ride.queryByRole("button", { name: "City Intelligence" })).toBeNull();
});

it("jumps after a camera click and movement, but preserves keyboard camera activation", async () => {
  const user = userEvent.setup();
  useAtlas.setState({ walk: true });
  render(
    <main>
      <canvas aria-label="Street" tabIndex={-1} />
      <Instruments />
    </main>,
  );
  const canvas = screen.getByLabelText<HTMLCanvasElement>("Street");
  const jump = vi.fn();
  const input = attachInput(canvas, {
    jump,
    look: vi.fn(),
    pan: vi.fn(),
    zoom: vi.fn(),
    stop: vi.fn(),
    walk: () => true,
    chase: () => false,
  });
  try {
    const camera = screen.getByRole("button", { name: "Third-person walking" });
    await user.click(camera);
    await user.keyboard("{Shift>}{w>} {/w}{/Shift}");
    expect(jump).toHaveBeenCalledOnce();
    expect(camera).toHaveAttribute("aria-pressed", "true");
    screen.getByRole("button", { name: "Face north" }).focus();
    await user.tab();
    expect(camera).toHaveFocus();
    await user.keyboard(" ");
    expect(camera).toHaveAttribute("aria-pressed", "false");
    expect(camera).toHaveFocus();
    expect(jump).toHaveBeenCalledOnce();
  } finally {
    input.destroy();
  }
});

it("opens Places from a live position even with the minimap disabled", async () => {
  const user = userEvent.setup();
  useAtlas.setState({
    preferences: { ...useAtlas.getState().preferences, map: false },
    x: 0,
    y: 0,
  });
  render(<Instruments />);
  const location = screen.getByRole("button", {
    name: /Current location: .*HSR Layout BDA Complex/,
  });
  await user.click(location);
  expect(useAtlas.getState().panel).toBe("Places");
});
