import { expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { walkViews } from "../../walk-views";
import { angle, at, network } from "./network";
import { simulation } from "./simulation";
import { minLane } from "./junctions";
import { schedule } from "./schedule";
import { vehicleModel } from "./vehicle-model";
import { fleetKinds, fleetStyle } from "./fleet-style";
import type { Frame } from "./types";

const morning: Frame = {
  x: -1041.88,
  y: 203.01,
  heading: 249,
  height: 1.7,
  walk: true,
  ms: Date.parse("2026-12-18T08:35+05:30"),
  profile: "Calendar",
  rain: false,
  density: 100,
  compact: false,
  eco: false,
  replay: 0,
};
const hsr = network(JSON.parse(readFileSync("public/atlas/life.json", "utf8")));
function traffic(frame: Frame) {
  return simulation(hsr)
    .advance(frame, 0)
    .actors.filter((a) => a.motor);
}

it("mixes local vehicle bodies on actual HSR roads reproducibly", () => {
  const sample = traffic(morning);
  expect(sample.map((a) => a.kind)).toEqual(
    traffic(morning).map((a) => a.kind),
  );
  const all = [...sample];
  for (const [x, y] of [
    [-1105, -1012],
    [527, 241],
    [1298, -561],
    [497, -688],
  ]) {
    for (const hours of [0, 4, 9])
      all.push(
        ...traffic({ ...morning, x, y, ms: morning.ms + hours * 3600000 }),
      );
  }
  const kinds = new Set(all.map((a) => a.kind));

  expect(kinds.size).toBeGreaterThanOrEqual(29);
  const two = all.filter((a) => a.width < 1);
  expect(new Set(two.map((a) => a.kind)).size).toBe(10);
  expect(two.length).toBeGreaterThan(all.length * 0.4);
  for (const a of all) {
    expect(a.edge.width, a.kind).toBeGreaterThanOrEqual(
      minLane(a.width, a.length),
    );
    expect(a.width).toBe(fleetStyle(a.kind, a.seed).width);
  }
});

it("only runs school buses on wide approaches during weekday arrival or dismissal", () => {
  const plan = schedule(morning);
  expect(vehicleModel("van", plan, 3, 8, 3)).toBe("school");
  expect(vehicleModel("van", plan, 3, 7, 3)).not.toBe("school");
  const school = hsr.edges.filter(
    (e) => e.zone === 3 && e.kind === 0 && e.width >= 8 && e.length > 26,
  );
  expect(school.length).toBeGreaterThan(0);
  const [x, y] = [-199.01, -293.04];
  const count = (frame: Frame) =>
    traffic({ ...frame, x, y }).filter((a) => a.kind === "school").length;
  const arrival = { ...morning, ms: Date.parse("2026-12-18T07:15:00+05:30") };
  expect(count(arrival)).toBeGreaterThan(0);
  expect(count({ ...arrival, profile: "Holiday" })).toBe(0);
  expect(count({ ...morning, ms: morning.ms + 3600000 * 5 })).toBe(0);
});

it("plans the long pickup around the sharp exit beyond HSR edge 122", () => {
  const pickup = fleetStyle("pickup", 1);
  const width = minLane(pickup.width, pickup.length);
  expect(hsr.remaining(7, 122)).toBeGreaterThan(165);
  expect(hsr.remaining(width, 122)).toBeLessThan(165);
  const approach = {
    ...morning,
    x: -1891.36,
    profile: "Weekday" as const,
    y: 257.22,
    heading: 0,
    ms: Date.parse("2026-12-18T11:05:00+05:30"),
  };
  expect(
    traffic(approach).some((a) => a.kind === "pickup" && a.edge.id === 122),
  ).toBe(false);
});
it("keeps school traffic on narrower streets in passenger vans", () => {
  const plan = schedule(morning);
  expect(vehicleModel("van", plan, 3, 7, 2323191729)).toBe("van");
});

it("does not keep spawning traffic on an approach already queued in the rain", () => {
  const sim = simulation(hsr);
  const frame: Frame = {
    ...morning,
    x: 522.66,
    y: 236.39,
    heading: 11,
    profile: "Weekday",
    rain: true,
    ms: Date.parse("2026-12-18T18:15:00+05:30"),
  };
  let queues = 0;
  for (let tick = 1; tick <= 120 * 5; tick++) {
    if (tick % 30) {
      sim.advance(frame, 0.2);
      continue;
    }
    const stopped = new Map<number, number>();
    for (const a of sim.advance(frame, 0).actors) {
      if (a.motor && a.waiting >= 2 && !a.pause && a.edge.id >= 0)
        stopped.set(a.edge.id, (stopped.get(a.edge.id) ?? 0) + 1);
    }
    const after = sim.advance(frame, 0.2).actors;
    for (const [edge, count] of stopped) {
      if (count < 3) continue;
      queues++;
      expect(
        after.some((a) => a.motor && a.edge.id === edge && a.life < 0.1),
        `edge ${edge} at ${tick / 5}s`,
      ).toBe(false);
    }
  }
  expect(queues).toBeGreaterThan(0);
});

it("can dispatch every fleet body and seeds only feasible first turns across the day", () => {
  const kinds = new Set<string>();
  for (const { x, y, bearing: heading } of walkViews) {
    for (let slot = 0; slot < 96; slot++) {
      const frame = {
        ...morning,
        x,
        y,
        heading,
        ms: morning.ms + 900000 * slot,
        profile: "Weekday" as const,
      };
      for (const a of traffic(frame)) {
        kinds.add(a.kind);
        const width = minLane(a.width, a.length);
        const { edge, target } = a;
        if (!target || Math.min(edge.width, target.width) < width)
          throw Error(`Missing onward lane for ${a.kind} on edge ${edge.id}`);
        if (
          a.length > 5 &&
          Math.abs(angle(at(target, 0).yaw - at(edge, edge.length).yaw)) > 0.67
        )
          throw Error(
            `Impossible turn for ${a.kind} from ${edge.id} to ${target.id}`,
          );
      }
    }
  }
  // School activity occurs beyond the eight general Walk viewpoints.
  const school = {
    ...morning,
    x: -199.01,
    y: -293.04,
    ms: Date.parse("2026-12-18T07:15+05:30"),
  };
  for (const a of traffic(school)) kinds.add(a.kind);
  expect(kinds).toEqual(new Set(fleetKinds));
});
