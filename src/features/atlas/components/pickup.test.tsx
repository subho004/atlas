import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, it, expect, vi } from "vitest";
import { useAtlas } from "../store";
import { subscribe } from "../missions/events";
import { Pickup } from "./pickup";
afterEach(() => useAtlas.setState(useAtlas.getInitialState(), true));
const visit = {
  walk: true,
  x: 1288.5,
  y: -561.5,
  now: Date.parse("2026-12-18T12:00:00+05:30"),
};
it("allows an on-foot pickup from the open simulated display", async () => {
  const listener = vi.fn(),
    off = subscribe(listener);
  try {
    useAtlas.setState(visit);
    render(<Pickup />);
    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "Collect fruit basket" }));
    expect(listener).toHaveBeenCalledWith(
      expect.objectContaining({ event: "pickup" }),
    );
  } finally {
    off();
  }
});
it.each([
  { walk: false },
  { x: 1287 },
  { x: 1291 },
  { y: -565 },
  { switching: true },
  { now: visit.now + 43200000 },
])("keeps the pickup unavailable for %o", (change) => {
  useAtlas.setState({ ...visit, ...change });
  render(<Pickup />);
  expect(screen.queryByRole("button")).toBeNull();
});
