import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { network, at } from "./network";
import { simulation } from "./simulation";
import type { Frame } from "./types";
import { overlaps } from "./spacing";
import { schedule, demand, person, destination, vehicle } from "./schedule";

const frame: Frame = {
  x: 527,
  y: 241,
  height: 1.7,
  heading: 0,
  walk: true,
  ms: Date.parse("2026-12-18T08:30:00+05:30"),
  profile: "Weekday",
  rain: false,
  density: 100,
  compact: false,
  eco: false,
  replay: 0,
};
const crossing = [
  [
    0,
    5,
    8,
    [
      [0, -35],
      [0, 35],
    ],
    [1],
  ],
  [
    0,
    5,
    8,
    [
      [0, 35],
      [0, 135],
    ],
    [],
  ],
  [
    1,
    1,
    1.2,
    [
      [-18, 1],
      [-5, 1],
    ],
    [3],
  ],
  [
    2,
    1,
    2,
    [
      [-5, 1],
      [5, 1],
    ],
    [4],
  ],
  [
    1,
    1,
    1.2,
    [
      [5, 1],
      [28, 1],
    ],
    [],
  ],
];
it("rejects broken route links and degenerate lanes", () => {
  expect(() =>
    network([
      [
        0,
        1,
        7,
        [
          [0, 0],
          [0, 1],
        ],
        [18],
      ],
    ]),
  ).toThrow();
  expect(() =>
    network([
      [
        1,
        0,
        1,
        [
          [0, 0],
          [0, 0],
        ],
        [],
      ],
    ]),
  ).toThrow();
  expect(() =>
    network([
      [
        0,
        0,
        7,
        [
          [0, 0],
          [1, 1],
        ],
        [1],
      ],
      crossing[2],
    ]),
  ).toThrow();
});
it("selects routes and occupations by time, surrounding land use and day", () => {
  const rush = schedule(frame),
    holiday = schedule({ ...frame, profile: "Holiday" });
  expect(rush.school).toBe(true);
  expect(holiday.school).toBe(false);
  expect(demand(rush, 3, false)).toBeGreaterThan(demand(holiday, 3, false));
  expect(destination(rush, "office", 0, 1)).toBe(2);
  const kinds = Array.from({ length: 120 }, (_, i) => person(rush, 3, i));
  expect(kinds).toContain("student");
  const cars = Array.from({ length: 500 }, (_, i) => vehicle(rush, 9, 8, 5, i));
  expect(new Set(cars).size).toBeGreaterThan(10);
  expect(cars).toContain("airport");
  expect(cars.map((_, i) => vehicle(rush, 9, 0, 5, i))).not.toContain(
    "airport",
  );
});
it("matches at 30 and 60 fps and stops before the player", () => {
  const road = network(crossing);
  function sample(hz: number) {
    const sim = simulation(road);
    const view = { ...frame, x: 0, y: 0, density: 180 };
    const first = sim
      .advance(view, 0)
      .actors.filter((a) => a.motor && a.y < 0)
      .map((a) => a.id);
    expect(first.length).toBeGreaterThan(0);
    for (let i = 0; i < 10 * hz; i++) sim.advance(view, 1 / hz);
    const snapshot = sim.advance(view, 0);
    return snapshot.actors
      .filter((a) => first.includes(a.id))
      .map((a) => [a.x, a.y, a.speed]);
  }
  const first = sample(30);
  expect(first).toEqual(sample(60));
  for (const [, y, speed] of first) {
    expect(y).toBeLessThan(-1);
    expect(speed).toBeLessThan(0.1);
  }
});
describe("released graph", () => {
  it("keeps traffic bounded, diverse and separated over multiple windows and locations", () => {
    const net = network(
      JSON.parse(readFileSync("public/atlas/life.json", "utf8")),
    );
    expect(net.edges.length).toBeGreaterThan(10000);
    const sim = simulation(net);
    for (const e of net.edges)
      if (e.kind === 2 && e.id % 29 === 0)
        expect(at(e, e.length).x).toBeCloseTo(e.line.at(-1)?.[0] ?? Infinity);
    const kinds = new Set<string>();
    for (const [x, y] of [
      [527, 241],
      [1298, -561],
      [55, -432],
      [175, -49],
      [0, 0],
    ]) {
      const view = { ...frame, x, y };
      const initial = sim.advance(view, 0);
      const snapshot = initial.actors.map((a) => a.seed);
      for (let t = 0; t < 130; t++) sim.advance(view, 0.1);
      const { actors, pool } = sim.advance(view, 0);
      expect(pool).toBeLessThan(260);
      expect(actors.length).toBeGreaterThan(10);
      expect(actors.some((a) => a.travel > 2)).toBeTruthy();
      for (let i = 0; i < actors.length; i++) {
        const a = actors[i];
        kinds.add(a.kind);
        for (let j = 0; j < i; j++)
          if (overlaps(a, actors[j]))
            throw Error("overlap " + a.kind + " " + actors[j].kind);
      }
      expect(sim.advance({ ...view, density: 0 }, 0).actors).toHaveLength(0);
      expect(sim.advance(view, 0).actors.map((a) => a.seed)).toEqual(snapshot);
      sim.advance({ ...view, density: 0 }, 0);
    }
    expect(kinds.size).toBeGreaterThan(15);
  }, 20000);
});

it("keeps both types of traffic moving past the 19th Main sidewalk after a minute", () => {
  const net = network(
    JSON.parse(readFileSync("public/atlas/life.json", "utf8")),
  );
  const sim = simulation(net);
  const view = {
    ...frame,
    x: 523.13,
    y: 234.87,
    heading: 11,
    ms: Date.parse("2026-12-18T08:35:00+05:30"),
  };
  for (let i = 0; i < 600; i++) sim.advance(view, 0.1);
  const { actors } = sim.advance(view, 0);
  const near = actors.filter(
    (a) => Math.hypot(a.x - view.x, a.y - view.y) < 55,
  );
  expect(near.filter((a) => a.motor && a.speed > 0.5).length).toBeGreaterThan(
    1,
  );
  expect(near.filter((a) => !a.motor && a.speed > 0.35).length).toBeGreaterThan(
    near.filter((a) => !a.motor).length * 0.4,
  );
}, 15000);

it("keeps vans and freight off pinch points, including during the delivery peak", () => {
  const midday = schedule({
    ...frame,
    ms: Date.parse("2026-12-18T12:15:00+05:30"),
  });
  for (let seed = 0; seed < 200; seed++)
    expect(["bike", "electric", "scooter"]).toContain(
      vehicle(midday, 4, 0, 6, seed),
    );
});

it("clears the conflict between crossing turns in front of the café after queues form", () => {
  const sim = simulation(
    network(JSON.parse(readFileSync("public/atlas/life.json", "utf8"))),
  );
  const view = {
    ...frame,
    x: 497.35,
    y: -688.37,
    heading: 11,
    ms: Date.parse("2026-12-18T11:59:00+05:30"),
  };
  let flowing = 0;
  for (let i = 0; i < 900; i++) {
    const { actors } = sim.advance(view, 0.2);
    if (
      i >= 600 &&
      actors.some(
        (a) =>
          a.motor &&
          a.speed > 0.4 &&
          a.y > view.y &&
          Math.hypot(a.x - view.x, a.y - view.y) < 55 &&
          Math.abs(Math.atan2(a.x - view.x, a.y - view.y) - 0.192) < 0.61,
      )
    )
      flowing++;
  }
  const stuck = sim
    .advance(view, 0)
    .actors.filter(
      (a) =>
        a.motor &&
        a.waiting > 80 &&
        Math.hypot(a.x - view.x, a.y - view.y) < 55,
    );
  expect(stuck.length).toBeLessThan(4);
  expect(flowing).toBeGreaterThan(60);
}, 30000);

it("keeps model demand finite through flights, crowds, rain, replay and departure", () => {
  const sim = simulation(
    network(JSON.parse(readFileSync("public/atlas/life.json", "utf8"))),
  );
  const rush = {
    ...frame,
    x: -1041.8,
    y: 204.18,
    heading: 249,
    ms: Date.parse("2026-12-18T08:35:00+05:30"),
  };
  const first = sim.advance(rush, 0);
  expect(
    first.actors.some((a) => a.kind === "bus" || a.kind === "airport"),
  ).toBe(true);
  const ids = first.actors.map((a) => a.seed);
  const mobile = sim.advance({ ...rush, compact: true, rain: true }, 0.1);
  expect(mobile.actors.length).toBeLessThan(ids.length);
  const flight = sim.advance({ ...rush, height: 345, walk: false }, 0.1);
  expect(flight.actors.length).toBeLessThanOrEqual(375);
  expect(flight.actors.some((a) => a.motor)).toBe(true);
  expect(
    sim.advance({ ...rush, replay: 1 }, 0).actors.map((a) => a.seed),
  ).toEqual(ids);
  expect(sim.advance({ ...rush, density: 0 }, 0.1).actors.length).toBe(0);
});

it("updates demand across clock windows without rewinding traffic or accelerating movement", () => {
  const sim = simulation(network(crossing));
  const start = { ...frame, x: 0, y: 0, density: 180 };
  const first = sim.advance(start, 0.1);
  const seeds = first.actors.map((a) => a.seed);
  expect(seeds.length).toBeGreaterThan(0);
  const jump = { ...start, ms: start.ms + 2 * 3600000 };
  const next = sim.advance(jump, 0.1);
  expect(next.plan.name).toBe("Midday");
  expect(next.actors.map((a) => a.seed)).toEqual(seeds);
  expect(next.seconds).toBeCloseTo(0.2);
  expect(sim.advance({ ...jump, replay: 1 }, 0).seconds).toBe(0);
});

it("keeps the occupied car when changing the date into the monsoon", () => {
  const sim = simulation(network(crossing));
  const start = { ...frame, x: 0, y: 0, density: 180 };
  const car = sim.advance(start, 0.1).actors.find((a) => a.motor);
  if (!car) throw Error("Missing car");
  const drive = { id: car.id, pedal: 0 };
  const next = sim.advance(
    {
      ...start,
      drive,
      rain: true,
      ms: Date.parse("2026-06-21T08:35:00+05:30"),
    },
    0.1,
  );
  expect(next.plan.rain).toBe(true);
  expect(next.actors.some((a) => a.id === drive.id)).toBe(true);
  expect(next.seconds).toBeCloseTo(0.2);
});

it("keeps the street clock and nearby walkers through a profile change, then clears the overnight surplus", () => {
  const sim = simulation(
    network(JSON.parse(readFileSync("public/atlas/life.json", "utf8"))),
  );
  const morning = sim.advance(frame, 0.2);
  const ids = morning.actors.map((a) => a.id);
  const night = {
    ...frame,
    profile: "Holiday" as const,
    ms: frame.ms - 6 * 3600000,
  };
  const first = sim.advance(night, 0.1);
  expect(first.seconds).toBeCloseTo(0.3);
  expect(first.actors.filter((a) => ids.includes(a.id)).length).toBeGreaterThan(
    ids.length * 0.65,
  );
  for (let i = 0; i < 100; i++) sim.advance(night, 0.1);
  expect(first.actors.length).toBeLessThan(ids.length * 0.45);
});
