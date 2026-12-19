import { expect, it } from "vitest";
import { network } from "./network";
import { spawn } from "./population";
import { collect, move } from "./routing";
import { destination, person, schedule, vehicle } from "./schedule";

const at = (
  hour: number,
  rain = false,
  profile: "Weekday" | "Weekend" = "Weekday",
) =>
  schedule({
    ms: Date.parse("2026-12-18T00:00:00+05:30") + hour * 3600000,
    profile,
    rain,
    density: 100,
  });
const seeds = Array.from({ length: 1000 }, (_, i) => i);
const net = network([
  [
    1,
    0,
    2,
    [
      [0, 0],
      [0, 10],
    ],
    [1],
  ],
  [
    3,
    6,
    1,
    [
      [0, 10],
      [4, 10],
    ],
    [2],
  ],
  [
    3,
    6,
    1,
    [
      [4, 10],
      [0, 10],
    ],
    [3],
  ],
  [
    1,
    0,
    2,
    [
      [0, 10],
      [0, 0],
    ],
    [0],
  ],
]);
const lunch = at(13);
function walker(seed: number, group = 0) {
  return spawn(
    { seed, group, lane: seed, s: 9.9, d: 5, member: 0, edge: net.edges[0] },
    lunch,
    seed,
    net,
  );
}
it("finds solo riders at restaurants through both commutes, lunch and rain", () => {
  for (const hour of [9, 13, 18.5]) {
    const p = at(hour, true);
    const deliveries = (zone: number, dining = false) =>
      seeds.filter((seed) => person(p, zone, seed, dining) === "delivery")
        .length;
    expect(deliveries(0, true)).toBeGreaterThan(210);
    expect(deliveries(0)).toBeLessThan(80);
    expect(deliveries(3, true) + deliveries(4, true)).toBe(0);
    expect(seeds.some((seed) => person(p, 2, seed) === "office")).toBe(true);
    expect(
      seeds.filter((seed) => vehicle(p, 7, 0, 1, seed) === "courier").length,
    ).toBeGreaterThan(100);
  }
  expect(
    seeds.every((seed) => person(at(7.5), 0, seed, true) !== "delivery"),
  ).toBe(true);
});
it("uses restaurant entrances on residential pavements without putting couriers in families", () => {
  const couriers = seeds
    .map((seed) => walker(seed))
    .filter((a) => a.kind === "delivery");
  expect(couriers.length).toBeGreaterThan(210);
  expect(seeds.every((seed) => walker(seed, 1).kind !== "delivery")).toBe(true);
  const rider = couriers.find((a) => a.goal === 6)!;
  expect(rider.target?.kind).toBe(3);
  move(rider, 0.2, net, lunch, () => true);
  move(rider, 4, net, lunch, () => true);
  expect(rider.pause).toBeGreaterThan(2);
  expect([0, 2]).toContain(rider.goal);
});
it("redirects stopped couriers to weekday offices and evening homes", () => {
  const junction = network([
    [
      0,
      6,
      7,
      [
        [0, -100],
        [0, 0],
      ],
      [1, 2],
    ],
    [
      0,
      0,
      7,
      [
        [0, 0],
        [60, 80],
      ],
      [],
    ],
    [
      0,
      2,
      7,
      [
        [0, 0],
        [-60, 80],
      ],
      [],
    ],
  ]);
  const rider = (seed: number) =>
    spawn(
      {
        seed,
        group: 0,
        lane: seed,
        s: 50,
        d: 5,
        member: 0,
        edge: junction.edges[0],
      },
      lunch,
      seed,
      junction,
      undefined,
      "courier",
    );
  // Nearly equal seeded turn scores at the two symmetric exits.
  const a = rider(12);
  expect(a.goal).toBe(2);
  expect(a.target?.zone).toBe(2);
  const previous = a.link;
  a.pickup = a.s;
  collect(a, at(19), junction);
  expect(a.pause).toBeGreaterThan(2);
  expect(a.goal).toBe(0);
  expect(a.target?.zone).toBe(0);
  expect(a.link).not.toBe(previous);
  const committed = rider(a.seed);
  committed.committed = true;
  committed.pickup = committed.s;
  collect(committed, at(19), junction);
  expect(committed.target?.zone).toBe(2);
  const office = (p: typeof lunch) =>
    seeds.filter((seed) => destination(p, "courier", 6, seed) === 2).length;
  expect(office(lunch)).toBeGreaterThan(500);
  expect(office(at(13, false, "Weekend"))).toBe(0);
});

it("boosts lunch motorbike pickups even after bus and freight reservations", () => {
  for (const width of [7, 8]) {
    const before = at(11);
    let extra = 0;
    for (const seed of seeds) {
      const original = vehicle(before, width, 1, 1, seed);
      const meal = vehicle(lunch, width, 1, 1, seed);
      if (original === meal) continue;
      expect(["bike", "scooter", "electric"]).toContain(original);
      expect(meal).toBe("courier");
      extra++;
    }
    expect(extra).toBeGreaterThan(25);
  }
});
