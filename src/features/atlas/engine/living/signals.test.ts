import { gunzipSync } from "node:zlib";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { hire, itinerary } from "./city-drive";
import { network, prepareNetwork } from "./network";
import { controls, phase, trafficControl } from "./signals";
import { simulation } from "./simulation";
import { followingSpeed, overlaps } from "./spacing";
import { passParked } from "./kerb";
import { collection, collect } from "./routing";
import { schedule } from "./schedule";

const graph = network([
  [
    0,
    5,
    9,
    [
      [0, -80],
      [0, 0],
    ],
    [3, 4],
  ],
  [
    0,
    5,
    8,
    [
      [-80, 4],
      [-4, 4],
    ],
    [3],
  ],
  [
    0,
    5,
    8,
    [
      [4, 80],
      [4, 8],
    ],
    [4],
  ],
  [
    0,
    5,
    9,
    [
      [0, 8],
      [0, 80],
    ],
    [],
  ],
  [
    0,
    5,
    8,
    [
      [4, 4],
      [80, 4],
    ],
    [],
  ],
]);
const frame = {
  x: 0,
  y: 0,
  heading: 0,
  height: 1.7,
  walk: false,
  ms: Date.parse("2026-12-18T08:35+05:30"),
  profile: "Weekday" as const,
  rain: false,
  density: 100,
  compact: false,
  eco: false,
  replay: 0,
};

it("coordinates opposite approaches and clears both axes before each release", () => {
  const lights = controls(graph.edges);
  expect(lights.size).toBe(3);
  const [main, cross, opposite] = graph.edges.map((e) => lights.get(e));
  if (!main || !cross) throw Error("missing signals");
  expect(opposite).toEqual(main);
  expect(
    [0, 25, 28, 30, 47, 50, 52].map((t) => [phase(main, t), phase(cross, t)]),
  ).toEqual([
    ["green", "red"],
    ["amber", "red"],
    ["red", "red"],
    ["red", "green"],
    ["red", "amber"],
    ["red", "red"],
    ["green", "red"],
  ]);
  expect(controls(graph.edges.map((e) => ({ ...e, width: 5.6 }))).size).toBe(0);
  expect(controls(graph.edges.map((e) => ({ ...e, next: [] }))).size).toBe(0);
});

it("prevents a new spawn inside the setback and lets a committed vehicle clear amber", () => {
  const a = hire({ x: 0, y: -3, heading: 0 });
  a.edge = graph.edges[0];
  a.s = 77;
  const { gapAtLight, maySpawn } = trafficControl(graph);
  expect(maySpawn(a)).toBe(false);
  a.s = 70;
  expect(maySpawn(a)).toBe(true);
  a.speed = 2;
  expect(Number.isFinite(gapAtLight(a, 26, false))).toBe(true);
  a.speed = 8;
  expect(gapAtLight(a, 26, false)).toBe(Infinity);
  a.committed = true;
  expect(gapAtLight(a, 31, false)).toBe(Infinity);
});

it("holds an auto on red without reporting a blocked route or an early kerb arrival", () => {
  const sim = simulation(graph);
  const view = { ...frame, density: 0 };
  for (let n = 0; n < 155; n++) sim.advance(view, 0.2);
  const car = hire({ x: 0, y: -12, heading: 0 });
  const dest = { x: 0, y: -2 };
  const trip = itinerary(car, [car, dest], dest);
  const drive = { id: car.id, pedal: 0, car };
  for (let n = 0; n < 90; n++) sim.advance({ ...view, drive }, 0.2);
  expect(car.y).toBeCloseTo(-2.25 - car.length / 2, 1);
  expect(car.waiting).toBe(0);
  expect(trip?.arrived).toBe(false);
  for (let n = 0; n < 40; n++) sim.advance({ ...view, drive }, 0.2);
  expect(trip?.arrived).toBe(true);
});

it("increases following space in rain and permits filtering only within verified clearance", () => {
  const a = hire(frame),
    b = hire(frame);
  a.edge = b.edge = graph.edges[0];
  b.speed = 5;
  expect(followingSpeed(a, b, 4, true)).toBeLessThan(
    followingSpeed(a, b, 4, false),
  );
  expect(followingSpeed(a, b, 4, false)).toBeLessThan(
    followingSpeed(a, b, 9, false),
  );
  a.width = b.width = 0.82;
  b.s = 8;
  b.pause = 4;
  b.lateral = -0.72;
  passParked(a, [b], 0, 0.05);
  expect(a.lateral).toBeCloseTo(0.0325);
  a.lateral = 0;
  b.width = 2;
  passParked(a, [b], 0, 0.05);
  expect(a.lateral).toBe(0);
});

it("parks local scooters off peak and releases them after a bounded dwell", () => {
  const a = hire(frame);
  a.kind = "scooter";
  a.width = 0.82;
  a.edge = { ...graph.edges[0], zone: 0 };
  const plan = schedule({ ...frame, ms: Date.parse("2026-12-18T12:00+05:30") });
  for (let i = 0; i < 100 && !Number.isFinite(a.pickup); i++) {
    a.seed = i;
    collection(a, plan);
  }
  expect(a.pickup).toBeLessThan(70);
  a.s = a.pickup;
  collect(a, plan, graph);
  expect(a.pause).toBeGreaterThanOrEqual(12);
  expect(a.pause).toBeLessThan(25);
  expect(a.lateral).toBeLessThan(0);
  a.s = 0;
  collection(a, schedule(frame));
  expect(a.pickup).toBe(Infinity);
});

it("forms and releases real queues at 19th Main without overlapping stopped vehicles", () => {
  const g = network(JSON.parse(readFileSync("public/atlas/life.json", "utf8")));
  const sim = simulation(g);
  const stopped = new Set<number>(),
    released = new Set<number>();
  let peak = 0;
  for (let i = 0; i < 300; i++) {
    const { actors } = sim.advance(
      { ...frame, x: 522.66, y: 236.39, heading: 11 },
      0.2,
    );
    const queue = actors.filter(
      (a) => a.motor && Number.isFinite(a.redGap) && a.waiting > 0.5,
    );
    for (const a of queue) {
      stopped.add(a.id);
      const lane = queue.filter((b) => a.edge === b.edge);
      peak = Math.max(peak, lane.length);
      if (lane.some((b) => b !== a && overlaps(a, b)))
        throw Error("overlapping queue");
    }
    for (const a of actors)
      if (stopped.has(a.id) && a.speed > 1) released.add(a.id);
  }
  expect(peak).toBeGreaterThan(1);
  expect(released.size).toBeGreaterThan(3);
}, 15000);

it("clears the shallow Hebbal merge without trapping two converging lanes", async () => {
  const rows: unknown = JSON.parse(
    gunzipSync(readFileSync("public/atlas/region-life/-3_6.bin")).toString(),
  );
  const g = await prepareNetwork(rows, new AbortController().signal, {
    x: -5120,
    y: 13312,
  });
  const sim = simulation(g);
  let worst = 0;
  const passed = new Set<number>();
  for (let t = 0; t < 450; t++) {
    const { actors } = sim.advance({ ...frame, x: -5370, y: 14128 }, 0.2);
    for (const a of actors)
      if (a.motor) {
        worst = Math.max(worst, a.waiting);
        if (a.edge.id === 1559 && a.s > 2) passed.add(a.id);
      }
  }
  expect(passed.size).toBeGreaterThan(1);
  expect(worst).toBeLessThan(60);
}, 15000);
