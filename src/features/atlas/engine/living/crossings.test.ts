import { respond } from "./encounters";
import { expect, it, vi } from "vitest";
import { junctionLimit } from "./junctions";
import { network } from "./network";
import { spawn } from "./population";
import { random, schedule } from "./schedule";
import { overlaps, safeSpeed } from "./spacing";
import { move } from "./routing";

import { observations } from "./observations";
import { emit } from "../../missions/events";
vi.mock("../../missions/events", () => ({ emit: vi.fn() }));

const net = network([
  [
    0,
    0,
    8,
    [
      [0, -30],
      [0, 30],
    ],
    [],
  ],
  [
    2,
    0,
    2,
    [
      [-5, 0],
      [5, 0],
    ],
    [2],
  ],
  [
    1,
    0,
    1.2,
    [
      [5, 0],
      [8, 0],
    ],
    [],
  ],
  [
    1,
    0,
    1.2,
    [
      [-8, 0],
      [-5, 0],
    ],
    [1],
  ],
]);
const plan = schedule({
  ms: Date.parse("2026-12-18T11:59:00+05:30"),
  profile: "Weekday",
  rain: false,
  density: 100,
});

function pair() {
  const base = { seed: 3, lane: 2, group: 0, member: 0, d: 0 };
  const driver = spawn(
    { ...base, edge: net.edges[0], s: 24 },
    plan,
    1,
    net,
    undefined,
    "taxi",
  );
  const walker = spawn(
    { ...base, edge: net.edges[1], s: 1.5 },
    plan,
    2,
    net,
    undefined,
    "office",
  );
  return { driver, walker };
}

it("queues on the footway when the opposite kerb is blocked", () => {
  const { walker } = pair();
  const waiting = spawn(
    { edge: net.edges[3], s: 2.4, seed: 5, lane: 2, group: 0, member: 0, d: 0 },
    plan,
    3,
    net,
    undefined,
    "office",
  );
  walker.x = 4.8;
  walker.s = 9.8;
  walker.speed = 0;
  expect(safeSpeed(waiting, [walker], undefined, 1.4, false, 0.05)).toBe(0);
  walker.speed = 1.4;
  expect(safeSpeed(waiting, [walker], undefined, 1.4, false, 0.05)).toBe(1.4);
});

it("brakes before a pedestrian reaches the traffic lane at a zebra", () => {
  const { driver, walker } = pair();
  driver.speed = 3;
  walker.speed = 1.4;
  expect(safeSpeed(driver, [walker], undefined, 6, false, 0.05)).toBeLessThan(
    3,
  );
});

it("lets a vehicle already astride the zebra clear, then lets the walker cross", () => {
  const { driver, walker } = pair();
  driver.y = -0.5 * driver.length;
  driver.s = 30 + driver.y;
  walker.x = -0.5 * driver.width - 0.3;
  walker.s = 5 + walker.x;
  driver.speed = walker.speed = 0;
  for (let i = 0; i < 140; i++) {
    for (const a of [driver, walker]) {
      const other = a === driver ? walker : driver;
      const speed = safeSpeed(
        a,
        [other],
        undefined,
        a.motor ? 3 : 1.4,
        false,
        0.05,
      );
      a.speed = Math.min(speed, a.speed + 0.1);
      if (
        !move(
          a,
          a.speed * 0.05,
          net,
          plan,
          (p, yaw) => !overlaps({ ...a, ...p, yaw }, other),
        )
      )
        a.speed = 0;
    }
    expect(overlaps(driver, walker)).toBe(false);
  }
  expect(walker.x).toBeGreaterThan(4);
  expect(driver.y).toBeGreaterThan(5);
});

const merge = network([
  [
    0,
    0,
    8,
    [
      [-4, -20],
      [-4, 0],
    ],
    [2],
  ],
  [
    0,
    0,
    8,
    [
      [4, -20],
      [4, 0],
    ],
    [2],
  ],
  [
    0,
    0,
    8,
    [
      [0, 5],
      [0, 32],
    ],
    [],
  ],
]);

function approach(edge: number, s: number, kind = "taxi") {
  const candidate = {
    seed: 2,
    lane: 2,
    group: 0,
    member: 0,
    d: 0,
    edge: merge.edges[edge],
    s,
  };
  const vehicle = spawn(candidate, plan, edge + 1, merge, undefined, kind);
  vehicle.speed = 0;
  return vehicle;
}

it("keeps the junction clear when the lead car has left too little room for the follower", () => {
  const waiting = approach(0, 16);
  const lead = approach(2, 5.5);
  expect(junctionLimit(waiting, [lead], 4)).toBe(0);
  expect(waiting.committed).toBe(false);
  expect(junctionLimit(waiting, [], 4)).toBe(4);
});

it("lets the older queue through once and holds the conflicting turn until it clears", () => {
  const newer = approach(0, 16);
  const older = approach(1, 16);
  newer.waiting = 1;
  older.waiting = 6;
  expect(junctionLimit(newer, [older], 4)).toBe(0);
  expect(junctionLimit(older, [newer], 4)).toBe(4);
  newer.waiting = 10;
  expect(junctionLimit(newer, [older], 4)).toBe(0);
  for (let i = 0; i < 100; i++) {
    move(older, 0.2, merge, plan, () => true);
  }
  expect(older.edge).toBe(merge.edges[2]);
  expect(older.committed).toBe(false);
  expect(junctionLimit(newer, [older], 4)).toBe(4);
});

it("does not deadlock a merge when the earlier vehicle has just received its tick", () => {
  const first = approach(0, 16);
  const second = approach(1, 16);
  first.waiting = second.waiting = 2.1;
  expect(junctionLimit(second, [first], 4)).toBe(0);
  second.waiting += 0.05;
  expect(junctionLimit(first, [second], 4)).toBe(4);
});

it("reserves the next full opening for waiting freight when smaller vehicles fit first", () => {
  const truck = approach(0, 14.5, "tipper");
  const taxi = approach(1, 16);
  const partial = approach(2, 8);
  truck.waiting = 6;
  expect(junctionLimit(truck, [taxi, partial], 4)).toBe(0);
  expect(junctionLimit(taxi, [truck, partial], 4)).toBe(0);
  expect(junctionLimit(truck, [taxi], 4)).toBe(4);
  expect(junctionLimit(taxi, [truck], 4)).toBe(0);
});

it("protects the tail of a cow in the lane and releases after clearance", () => {
  const { driver, walker } = pair();
  Object.assign(walker, {
    kind: "cow",
    length: 2.42,
    width: 0.78,
    x: driver.width / 2 + 0.7,
  });
  driver.speed = 2;
  const yieldSpeed = () =>
    safeSpeed(driver, [walker], undefined, 6, false, 0.05);
  expect(yieldSpeed()).toBeLessThan(3);
  walker.x += 1;
  expect(yieldSpeed()).toBe(6);
});
it("anticipates a moving kerb arrival but never reserves for a paused walker", () => {
  const { driver, walker } = pair();
  Object.assign(walker, {
    edge: net.edges[3],
    target: net.edges[1],
    s: 2.75,
    x: -5.25,
    speed: 1.2,
  });
  driver.speed = 2;
  const yieldSpeed = () =>
    safeSpeed(driver, [walker], undefined, 6, false, 0.05);
  expect(yieldSpeed()).toBeLessThan(3);
  walker.pause = 2;
  expect(yieldSpeed()).toBe(6);
});

it("credits a yielding interaction only when both actors are in frame", () => {
  const { driver, walker } = pair();
  driver.speed = 3;
  walker.speed = 1.4;
  driver.braking = true;
  safeSpeed(driver, [walker], undefined, 6, false, 0.05);
  const see = observations(() => true);
  vi.mocked(emit).mockClear();
  see.actor(driver, driver);
  see.end();
  expect(emit).not.toHaveBeenCalledWith("yield", expect.anything());
  see.actor(driver, driver);
  see.actor(walker, walker);
  see.end();
  expect(emit).toHaveBeenCalledWith("yield", { value: "person" });
  expect(emit).toHaveBeenCalledWith("crossing", { value: "person" });
  expect(emit).toHaveBeenCalledWith("traffic", { value: "car" });
  expect(emit).toHaveBeenCalledWith("pedestrian", { value: "person" });
});

it("gives an approaching ambulance early merge priority without overriding a committed car", () => {
  const taxi = approach(0, 16);
  const ambulance = approach(1, 16, "ambulance");
  expect(junctionLimit(taxi, [ambulance], 4)).toBe(0);
  expect(junctionLimit(ambulance, [taxi], 4)).toBe(4);
  ambulance.committed = false;
  taxi.committed = true;
  expect(junctionLimit(ambulance, [taxi], 4)).toBe(0);
});

it("checks the occupied stripe then reaches the far kerb across 20 seeded gaps", () => {
  const traces = [];
  for (let seed = 1; seed <= 20; seed++) {
    const { walker, driver } = pair();
    driver.y = -0.5 * driver.length + random(seed);
    driver.s = 30 + driver.y;
    walker.x = -0.5 * driver.width - 0.45;
    walker.s = 5 + walker.x;
    walker.speed = driver.speed = 0;
    const hold = 10 + Math.floor(random(seed + 51) * 30);
    let glance = 0,
      release = -1,
      gap = 0;
    for (let t = 0; t < 240 && walker.x < 4.95; t++) {
      respond(walker, [driver], undefined, plan, 0.05);
      if (t < hold) glance = Math.max(glance, Math.abs(walker.attention ?? 0));
      for (const a of [driver, walker]) {
        const other = a.motor ? walker : driver;
        const limit = a.motor
          ? t < hold
            ? 0
            : 2 + random(seed + 32) * 2
          : 1.1 + random(seed + 65) * 0.55;
        const speed = safeSpeed(a, [other], undefined, limit, false, 0.05);
        a.speed = Math.min(speed, a.speed + 0.1);
        if (
          !move(
            a,
            a.speed * 0.05,
            net,
            plan,
            (p, yaw) => !overlaps({ ...a, ...p, yaw }, other),
          )
        )
          a.speed = 0;
      }
      if (walker.speed > 0.1 && release === -1) {
        release = t;
        gap = driver.y - driver.length * 0.5;
      }
      expect(overlaps(driver, walker)).toBe(false);
    }
    traces.push({ seed, hold, release, gap, glance });
    expect(release).toBeGreaterThan(hold);
    expect(gap).toBeGreaterThan(0);
    expect(Math.abs(walker.attention ?? 0)).toBeLessThan(0.1);
    expect(walker.x).toBeGreaterThanOrEqual(4.95);
  }
  if (process.env.ATLAS_TRACES) console.table(traces);
  expect(traces.every((t) => t.glance > 0.25)).toBe(true);
});
