import { readFileSync } from "node:fs";
import { beforeAll, expect, it } from "vitest";
import { junctionLimit } from "./junctions";
import { at, connect, network, type Network } from "./network";
import { spawn } from "./population";
import { schedule } from "./schedule";
import { safeSpeed } from "./spacing";
import { position } from "./routing";
import { simulation } from "./simulation";
import type { Frame } from "./types";

let graph: Network;
beforeAll(() => {
  graph = network(JSON.parse(readFileSync("public/atlas/life.json", "utf8")));
});

const base: Frame = {
  x: -1105.43,
  y: -1012.39,
  heading: 349,
  height: 1.7,
  walk: true,
  ms: Date.parse("2026-12-18T08:35:00+05:30"),
  manual: true,
  profile: "Weekday",
  rain: false,
  density: 100,
  compact: false,
  eco: false,
  replay: 0,
};

it.each([
  ["Service Road", base],
  ["19th Main", { ...base, x: 523.13, y: 234.87, heading: 11 }],
  ["Service Road at high density", { ...base, density: 180 }],
] as const)(
  "clears the nearest pedestrian crossing at %s",
  (_, frame) => {
    const sim = simulation(graph);
    // A path reversal resets steering timers. Measure real displacement over
    // a rolling interval, including when the same person changes footways.
    const anchors = new Map<number, { x: number; y: number; since: number }>();
    let longest = 0,
      seen = 0;
    for (let t = 0; t <= 100; t++) {
      if (t) for (let i = 0; i < 5; i++) sim.advance(frame, 0.2);
      for (const a of sim.advance(frame, 0).actors) {
        if (a.motor) continue;
        if (Math.hypot(a.x - frame.x, a.y - frame.y) > 12) {
          anchors.delete(a.id);
          continue;
        }
        seen++;
        const start = anchors.get(a.id);
        if (!start || Math.hypot(a.x - start.x, a.y - start.y) > 0.5)
          anchors.set(a.id, { x: a.x, y: a.y, since: t });
        else longest = Math.max(longest, t - start.since);
      }
    }
    expect(seen).toBeGreaterThan(100);
    expect(longest).toBeLessThan(40);
  },
  30000,
);

it("keeps runners on their route at Swabhiman Park", () => {
  const sim = simulation(graph);
  const frame = {
    ...base,
    x: 43.80298948071464,
    y: -430.3145162798464,
    heading: 0,
    ms: Date.parse("2026-12-18T17:10:00+05:30"),
  };
  let drift = 0,
    seen = 0;
  for (let i = 0; i < 180; i++) {
    for (const a of sim.advance(frame, 0.2).actors) {
      if (a.kind !== "runner") continue;
      const p = position(a, a.s);
      seen++;
      drift = Math.max(drift, Math.hypot(a.x - p.x, a.y - p.y));
    }
  }
  expect(seen).toBeGreaterThan(0);
  expect(drift).toBeLessThan(1);
}, 15000);

function routeUser(lane: number, target: number, kind: string, s: number) {
  const edge = graph.edges[lane];
  const a = spawn(
    { edge, seed: 1, lane, group: 0, member: 0, d: 0, s },
    schedule(base),
    lane,
    graph,
    undefined,
    kind,
  );
  a.target = graph.edges[target];
  a.link = connect(a.edge, a.target);
  a.speed = 0;
  return a;
}

it("holds conflicting traffic through the short approach on 17th Cross", () => {
  const car = routeUser(2375, 2371, "hatch", 111);
  const turning = routeUser(524, 523, "auto", 38);
  car.committed = true;
  expect(junctionLimit(turning, [car], 4)).toBe(0);
  expect(junctionLimit(turning, [], 4)).toBe(4);
});

it("follows the actual curve around the café instead of stopping for the opposite lane", () => {
  const scooter = routeUser(2819, 2813, "scooter", 0);
  const van = routeUser(2814, 2816, "van", 0);
  for (const [vehicle, s] of [
    [scooter, 1.29],
    [van, 3.09],
  ] as const) {
    if (!vehicle.link) throw Error("Missing connector");
    vehicle.edge = vehicle.link;
    vehicle.s = s;
    Object.assign(vehicle, at(vehicle.edge, s));
    vehicle.committed = true;
    vehicle.waiting = 5;
  }
  expect(safeSpeed(scooter, [van], undefined, 4, false, 0.05)).toBeCloseTo(1.1);
  van.target = scooter.target;
  expect(safeSpeed(scooter, [van], undefined, 4, false, 0.05)).toBe(0);
});

it("admits one walker at a time through the short café footway", () => {
  const approach = routeUser(
    8704,
    35052,
    "office",
    graph.edges[8704].length - 1,
  );
  const nearer = routeUser(
    18232,
    35053,
    "office",
    graph.edges[18232].length - 0.7,
  );
  const crossing = routeUser(35053, 8705, "office", 0.15);
  expect(safeSpeed(approach, [nearer], undefined, 1.4, false, 0.05)).toBe(0);
  expect(
    safeSpeed(nearer, [approach], undefined, 1.4, false, 0.05),
  ).toBeGreaterThan(0);
  expect(safeSpeed(approach, [crossing], undefined, 1.4, false, 0.05)).toBe(0);
  expect(safeSpeed(approach, [], undefined, 1.4, false, 0.05)).toBeGreaterThan(
    0,
  );
});
