import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, it, expect } from "vitest";
import { useAtlas } from "../store";
import { FlightControls } from "./flight-controls";
afterEach(() => useAtlas.setState(useAtlas.getInitialState(), true));
it("switches camera without changing altitude and reflects gravity", async () => {
  const user = userEvent.setup();
  useAtlas.setState({ altitude: 245, falling: true });
  render(<FlightControls />);
  const camera = screen.getByRole("button", { name: "Third-person flight" });
  await user.click(camera);
  expect(camera).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByText("245 m")).toBeVisible();
  expect(screen.getByRole("button", { name: "Gravity" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await user.click(camera);
  expect(camera).toHaveAttribute("aria-pressed", "false");
});
