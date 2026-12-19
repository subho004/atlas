import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, it, expect } from "vitest";
import { useAtlas } from "../store";
import { useMissions } from "../missions/engine";
import { Missions } from "./missions";
import { MissionsHud } from "./missions-hud";

beforeEach(() => {
  useMissions.setState({ ready: true });
  useAtlas.setState({ status: "" });
});
afterEach(() => {
  useAtlas.setState(useAtlas.getInitialState(), true);
  useMissions.setState(useMissions.getInitialState(), true);
});

it("offers a contextual mission and reveals its hint only when asked", async () => {
  const user = userEvent.setup();
  useMissions.setState({ suggestion: "steps" });
  render(<MissionsHud />);
  await user.click(
    screen.getByRole("button", { name: "Start First footsteps" }),
  );
  expect(screen.getByText(/Walk 5 m/)).toBeVisible();
  expect(screen.queryByText(/Select Walk/)).toBeNull();
  await user.click(screen.getByRole("button", { name: "Mission hint" }));
  expect(screen.getByText(/Select Walk/)).toBeVisible();
});

it("offers only unlocked, available missions and permits abandonment", async () => {
  const user = userEvent.setup();
  useMissions.setState({ unavailable: ["flight"] });
  render(<Missions />);
  expect(screen.queryByText("A name on the map")).toBeNull();
  expect(screen.queryByText("Above the rooftops")).toBeNull();
  await user.click(
    screen.getByRole("button", { name: "Start First footsteps" }),
  );
  expect(screen.getByText("Active mission")).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Abandon mission" }));
  expect(
    screen.getByRole("button", { name: "Start First footsteps" }),
  ).toBeVisible();
});
it("shows a completed mission's reward, profile and unlocked follow-ups", async () => {
  const user = userEvent.setup();
  useMissions.setState({ completed: ["steps"], features: ["movement"] });
  render(<Missions />);
  expect(
    screen.getByRole("button", { name: "Replay First footsteps" }),
  ).toBeVisible();
  expect(screen.getByText("A name on the map")).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Discovery profile" }));
  expect(screen.getByText("Street explorer")).toBeVisible();
  expect(screen.getByRole("progressbar")).toHaveValue(1);
});

it("filters the unlocked catalogue by activity, query, category and nearby location", async () => {
  const user = userEvent.setup();
  useAtlas.setState({ x: 497, y: -688 });
  render(<Missions />);
  const list = screen.getByLabelText("Mission collection");
  await user.selectOptions(list, "Nearby");
  await user.selectOptions(screen.getByLabelText("Mission category"), "City");
  expect(screen.getByText("Coffee on the corner")).toBeVisible();
  await user.type(screen.getByLabelText("Find a mission"), "missing");
  await user.click(screen.getByRole("button", { name: /Clear filters/ }));
  await user.selectOptions(list, "Today");
  expect(screen.getAllByRole("article").length).toBe(5);
  await user.selectOptions(list, "radio");
  expect(screen.getByText("Two frequencies")).toBeVisible();
});
