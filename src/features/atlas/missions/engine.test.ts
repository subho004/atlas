import { it, expect, beforeEach, afterEach } from "vitest";
import {
  useMissions,
  abandonMission,
  startMission,
  suggest,
  track,
  points,
  availability,
  clearNotice,
} from "./engine";
import { emit } from "./events";
import { empty, readProgress, saveProgress, registry } from "./session";
import { missions } from "./catalogue";
import { useAtlas } from "../store";
import { discover, missing } from "./world";
import { radioChange } from "./sound";
import { createReceiver } from "../radio/receiver";
import { channels } from "../radio/catalogue";

let stop: () => void;
const state = useMissions.getState;
beforeEach(() => {
  sessionStorage.clear();
  stop = track();
});
afterEach(() => {
  stop();
  sessionStorage.clear();
  useAtlas.setState(useAtlas.getInitialState(), true);
});
it("starts ready, ignores invalid distances and awards each badge once", () => {
  startMission("steps");
  emit("walk", { amount: NaN });
  emit("walk", { amount: -10 });
  emit("walk", { amount: 3 });
  expect(state().metres).toBe(3);
  stop();
  stop = track();
  expect(state().metres).toBe(3);
  emit("walk", { amount: 2 });
  emit("walk", { amount: 2 });
  startMission("steps");
  emit("walk", { amount: 5 });
  expect(state().completed).toEqual(["steps"]);
  expect(points(state())).toBe(10);
  expect(readProgress().history.map((entry) => entry.action)).toEqual([
    "Replayed",
    "Started",
    "Completed",
    "Started",
  ]);
});
it("rejects interrupted journeys, cross-vehicle credit and stale seats", () => {
  suggest(["ride"]);
  startMission("ride");
  emit("board", { value: "auto" });
  emit("journey", { value: "car", amount: 50 });
  emit("journey", { value: "auto", amount: 24 });
  expect(state().step).toBe(1);
  stop();
  stop = track();
  expect(state().step).toBe(0);
  emit("board", { value: "car" });
  emit("exit", { value: "interrupted" });
  expect(state().step).toBe(0);
  emit("board", { value: "auto" });
  emit("journey", { value: "auto", amount: 26 });
  expect(state().completed).toEqual(["ride"]);
});
it("rejects bad sessions and never trusts stored rewards", () => {
  for (const raw of [
    "{",
    ...[
      { version: 0 },
      { completed: ["unknown"] },
      { completed: ["ride"] },
      { features: ["time", "time"] },
      { shown: ["circuit"] },
      { active: "steps", step: 9 },
    ].map((v) => JSON.stringify({ ...empty(), ...v })),
  ]) {
    sessionStorage.setItem("atlas.discovery", raw);
    expect(readProgress()).toEqual(empty());
  }
});
it("does not transfer partial progress when a mission is abandoned", () => {
  startMission("steps");
  emit("walk", { amount: 4 });
  abandonMission();
  expect(readProgress().active).toBeUndefined();
  expect(state().metres).toBe(0);
});
it("never offers unavailable life, park or picking capabilities", () => {
  const disabled = missing(
    {
      ...useAtlas.getState(),
      preferences: { ...useAtlas.getState().preferences, density: 0 },
    },
    false,
  );
  expect(disabled).toEqual(
    expect.arrayContaining([
      "architecture",
      "parks",
      "animals",
      "life",
      "ride",
      "traffic",
      "activity",
    ]),
  );
  availability(disabled);
  suggest(["ride", "gardens", "wildlife"]);
  expect(state().suggestion).toBeUndefined();
});
it("distinguishes verified playback, failed playback and opt-in fallback", () => {
  const initial = createReceiver().snapshot();
  const current = channels.find((c) => c.provider === "original")!;
  suggest(["airwaves"]);
  startMission("airwaves");
  const failed = { ...initial, current, status: "error" as const };
  radioChange(failed, initial);
  expect(state().completed).toEqual([]);
  radioChange({ ...failed, favourites: [current.id] }, failed);
  expect(state().completed).toEqual(["airwaves"]);
  expect(state().features).not.toContain("radio");
  radioChange({ ...failed, status: "playing" }, failed);
  expect(state().features).toContain("radio");
  radioChange(initial, failed);
});
it("requires a real approach within the correct target radius and ordered evidence", () => {
  suggest(["gardens"]);
  startMission("gardens");
  emit("visit", { x: 690, y: -580 });
  expect(state().step).toBe(0);
  emit("visit", { x: 55, y: -432 });
  emit("visit", { x: 55, y: -432 });
  expect(state().step).toBe(1);
  emit("visit", { x: 690, y: -580 });
  expect(state().completed).toEqual(["gardens"]);
  clearNotice();
  suggest(["gardens"]);
  expect(state().suggestion).toBeUndefined();
});
it("excludes quick-tour displacements from walking distance", () => {
  stop();
  useAtlas.setState({ walk: true, status: "" });
  const ctrl = new AbortController();
  const sample = discover(ctrl.signal, true);
  try {
    startMission("steps");
    sample(0, 0, 1.7, false, 0);
    sample(8, 0, 1.7, false, 0);
    expect(state().metres).toBe(0);
    sample(10, 0, 1.7, false, 2);
    expect(state().metres).toBe(2);
  } finally {
    ctrl.abort();
  }
});
it("has unique IDs and reachable prerequisites", () => {
  expect(registry.size).toBe(missions.length);
  for (const m of missions) {
    expect(m.steps.length).toBeGreaterThan(0);
    expect(m.steps.at(-1)?.optional).not.toBe(true);
    for (const id of m.after ?? [])
      expect(registry.get(id)?.stage).toBeLessThan(m.stage);
  }
});
it("only credits the destination after an uninterrupted ride reaches its stop", () => {
  emit("board", { value: "auto" });
  expect(state().suggestion).toBe("dropoff");
  startMission("dropoff");
  emit("destination", { value: "Park" });
  emit("routeCancelled");
  expect(state().step).toBe(0);
  emit("dropoff", { value: "Park", amount: 30 });
  expect(state().completed).toEqual([]);
  emit("destination", { value: "Park" });
  expect(readProgress().step).toBe(0);
  emit("exit", { value: "auto" });
  expect(state().step).toBe(0);
  emit("board", { value: "auto" });
  emit("destination", { value: "Old stop" });
  emit("destination", { value: "New stop" });
  emit("dropoff", { value: "Old stop", amount: 30 });
  expect(state().locations).toEqual([]);
  emit("rideDistance", { value: "auto", amount: 35 });
  expect(state().completed).toEqual([]);
  emit("dropoff", { value: "New stop", amount: 38 });
  expect(state().completed).toEqual(["dropoff"]);
});

it("keeps earned badges through a retired starter and changed objectives", () => {
  sessionStorage.setItem(
    "atlas.discovery",
    JSON.stringify({
      ...empty(),
      completed: ["retired", "find"],
      active: "footing",
      step: 1,
      objective: "obsolete",
    }),
  );
  const updated = readProgress();
  expect(updated.completed).toEqual(["find"]);
  expect(updated.step).toBe(0);
  saveProgress(updated);
  expect(readProgress().completed).toEqual(["find"]);
});

it("counts only distance in the required area, then requires a street observation", () => {
  startMission("city-street");
  emit("walk", { amount: 40, x: 0, y: 0 });
  expect(state().metres).toBe(0);
  const site = { x: 498, y: -688 };
  emit("walk", { amount: 8, ...site });
  expect(state().step).toBe(1);
  emit("pedestrian", { value: "person", x: 0, y: 0 });
  expect(state().completed).toEqual([]);
  emit("pedestrian", { value: "person", ...site });
  expect(state().completed).toEqual(["city-street"]);
});

it("counts movement in the correct perspective and separates the two legs", () => {
  startMission("footing");
  emit("walk", { amount: 6, tags: ["first"] });
  expect(state().metres).toBe(0);
  emit("walk", { amount: 5, tags: ["third"] });
  expect(state().step).toBe(1);
  emit("walk", { amount: 5, tags: ["first"] });
  expect(state().completed).toEqual(["footing"]);
});
