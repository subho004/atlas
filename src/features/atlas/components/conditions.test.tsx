import { act, render, screen } from "@testing-library/react";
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

it("pauses a chosen time, plays from it and returns to live IST", async () => {
  const user = userEvent.setup();
  useAtlas.setState({ now: Date.parse("2026-12-18T07:00+05:30") });
  render(<ConditionsPanel />);
  const live = screen.getByRole("button", { name: "Live time" });
  expect(live).toHaveAttribute("aria-pressed", "true");
  await user.tripleClick(screen.getByLabelText("Time"));
  await user.paste("07:01");
  expect(screen.getByLabelText("Time")).toHaveValue("07:01");
  const pause = screen.getByRole("button", { name: "Pause" });
  expect(pause).toHaveAttribute("aria-pressed", "true");
  expect(live).toHaveAttribute("aria-pressed", "false");
  const faster = screen.getByRole("button", { name: "600×" });
  await user.click(faster);
  expect(faster).toHaveAttribute("aria-pressed", "true");
  await user.click(pause);
  expect(pause).toHaveAttribute("aria-pressed", "true");
  await user.click(live);
  expect(live).toHaveAttribute("aria-pressed", "true");
});

it("keeps street life running when confirming live time or changing speed", async () => {
  const user = userEvent.setup();
  render(<ConditionsPanel />);
  const before = useAtlas.getState().replay;
  await user.click(screen.getByRole("button", { name: "Live time" }));
  await user.click(screen.getByRole("button", { name: "60×" }));
  await user.click(screen.getByRole("button", { name: "Pause" }));
  expect(useAtlas.getState().replay).toBe(before);
});

it("shows estimated IST departures and changes the timetable with the day profile", async () => {
  const user = userEvent.setup();
  useAtlas.setState({ now: Date.parse("2026-12-21T05:15:15+05:30") });
  render(<ConditionsPanel />);
  const board = screen.getByRole("table", { name: /Yellow Line/i });
  expect(board).toHaveTextContent("Bommanahalli");
  expect(board).toHaveTextContent("05:15:30");
  expect(board).toHaveTextContent("05:25:30");
  expect(screen.getByText("At platform")).toBeVisible();
  await user.selectOptions(screen.getByLabelText("Day profile"), "Holiday");
  expect(board).toHaveTextContent("06:10:30");
  expect(board).toHaveTextContent("06:20:30");
  expect(screen.queryByText("At platform")).toBeNull();
});

it("does not restart local activity when looking at the Yellow Line", async () => {
  const before = useAtlas.getState().replay;
  render(<Places />);
  await userEvent
    .setup()
    .click(screen.getByRole("button", { name: "Yellow Line · viaduct" }));
  expect(useAtlas.getState().replay).toBe(before);
});

it("shows a sampled clock without a stale platform indicator during fast-forward", () => {
  const now = Date.parse("2026-12-21T05:15:15+05:30");
  useAtlas.setState({ now, clock: { instant: now, started: 0, rate: 600 } });
  render(<ConditionsPanel />);
  expect(screen.getByText("05:15:15 IST")).toBeVisible();
  expect(screen.getByText("05:15:30")).toBeVisible();
  expect(screen.queryByText("At platform")).toBeNull();
});

it("explains why there are no departures before passenger service began", () => {
  useAtlas.setState({ now: Date.parse("2025-08-10T09:00+05:30") });
  render(<ConditionsPanel />);
  expect(screen.getByText(/Passenger service began/)).toBeVisible();
  expect(screen.queryByRole("table", { name: /Yellow Line/i })).toBeNull();
});

it("seeks across day periods without requesting a population replay", async () => {
  const user = userEvent.setup();
  useAtlas.setState({ now: Date.parse("2026-12-18T08:35+05:30") });
  const replay = useAtlas.getState().replay;
  render(<ConditionsPanel />);
  await user.tripleClick(screen.getByLabelText("Time"));
  await user.paste("02:15");
  expect(screen.getByLabelText("Time")).toHaveValue("02:15");
  expect(useAtlas.getState().replay).toBe(replay);
});

it("reports stopped traffic separately from the signal subset", () => {
  useAtlas.setState({
    activity: {
      people: 3,
      motors: 12,
      near: 4,
      crossings: 0,
      queued: 5,
      activities: "2 at bus stops",
      atSignal: 2,
      pool: 20,
      phase: "Morning rush",
      district: "Main road",
      tickMs: 1,
      drawMs: 1,
      loaded: true,
    },
  });
  render(<ConditionsPanel />);
  expect(screen.getByLabelText("Local activity")).toHaveTextContent(
    "5 waiting · 2 on signal approaches",
  );
  expect(screen.getByLabelText("Local activity")).toHaveTextContent(
    "2 at bus stops",
  );
});

it("offers dated stage replays only near a simulated yard and keeps manual rain", async () => {
  const user = userEvent.setup();
  render(<ConditionsPanel />);
  expect(screen.queryByRole("group", { name: /Construction demo/ })).toBeNull();
  act(() =>
    useAtlas.setState({
      worksite: "Off shift",
      x: 1780,
      y: -831,
      weather: "Rain",
    }),
  );
  await user.click(screen.getByRole("button", { name: /Concrete frame/ }));
  expect(screen.getByLabelText("Weather")).toHaveValue("Rain");
  expect(screen.getByRole("button", { name: "1×" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect(screen.getByLabelText("Time of day")).toHaveValue("600");
});
