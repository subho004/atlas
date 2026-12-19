import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { it, expect, afterEach } from "vitest";
import { ConditionsPanel } from "./conditions";
import { Places } from "./places";
import { useAtlas } from "../store";

afterEach(() => useAtlas.setState(useAtlas.getInitialState(), true));
it("applies the monsoon preset and allows independent water and weather overrides", async () => {
  const user = userEvent.setup();
  render(<ConditionsPanel />);
  await user.selectOptions(screen.getByLabelText("Season"), "Monsoon");
  expect(screen.getByLabelText("Weather")).toHaveValue("Rain");
  await user.selectOptions(screen.getByLabelText("Weather"), "Clear");
  expect(screen.getByLabelText("Season")).toHaveValue("Monsoon");
  await user.click(screen.getByRole("checkbox", { name: /water/i }));
  expect(screen.getByRole("checkbox", { name: /water/i })).not.toBeChecked();
});
it("reports empty place searches", async () => {
  render(<Places />);
  await userEvent.setup().type(screen.getByRole("searchbox"), "unmapped");
  expect(screen.getByRole("status")).toHaveTextContent("No matching places");
});

it("shows the actual resolution scale on narrow screens", () => {
  useAtlas.setState({ scale: 1.25, fps: 55 });
  render(<ConditionsPanel />);
  expect(screen.getByLabelText("Rendering performance")).toHaveTextContent(
    "55 FPS · 1.25× resolution",
  );
});

it("replays local activity with the selected profile", async () => {
  const user = userEvent.setup();
  const before = useAtlas.getState().replay;
  render(<ConditionsPanel />);
  await user.selectOptions(screen.getByLabelText("Day profile"), "Holiday");
  const replay = screen.getByRole("button", { name: "Replay" });
  await user.click(replay);
  expect(screen.getByLabelText("Day profile")).toHaveValue("Holiday");
  expect(useAtlas.getState().replay).toBe(before + 1);
  const density = screen.getByRole("slider", { name: "Population density" });
  expect(density).toHaveValue("100");
  expect(replay).toBeEnabled();
});

it("explains when street activity is disabled", () => {
  const prefs = useAtlas.getState().preferences;
  useAtlas.setState({ preferences: { ...prefs, density: 0 } });
  render(<ConditionsPanel />);
  expect(screen.getByText("Off")).toBeVisible();
  expect(screen.getByRole("button", { name: "Replay" })).toBeDisabled();
});

it("shows the solar altitude and compass direction for the rendered scene", () => {
  useAtlas.setState({ sun: 53.65, azimuth: 180.05 });
  render(<ConditionsPanel />);
  expect(screen.getByText("Sun altitude 54° · 180° S")).toBeVisible();
});
