import { expect, it } from "vitest";
import { cornerSpeed, driveRate, driverLimits } from "./dynamics";
import { fleetKinds } from "./fleet-style";
import { connect, network } from "./network";

function road(r: number, side = 1) {
  const { edges } = network([
    [
      0,
      0,
      8,
      [
        [0, -100],
        [0, 0],
      ],
      [1],
    ],
    [
      0,
      0,
      8,
      [
        [side * r, r],
        [side * (r + 100), r],
      ],
      [],
    ],
  ]);
  const [edge, target] = edges;
  return {
    kind: "compact",
    edge,
    target,
    link: connect(edge, target),
    s: edge.length,
    speed: 0,
    turn: -side * Math.PI * 0.5,
  };
}

it("precomputes service limits for every released model and accounts for rain", () => {
  const limits = fleetKinds.map((kind) => driverLimits(kind, false));
  expect(new Set(limits).size).toBe(fleetKinds.length);
  for (const kind of fleetKinds) {
    const dry = driverLimits(kind, false),
      wet = driverLimits(kind, true);
    expect(Object.isFrozen(dry)).toBe(true);
    expect(dry).toBe(driverLimits(kind, false));
    expect(wet.grip).toBeLessThan(dry.grip);
    expect(wet.accel).toBeLessThan(dry.accel);
    expect(wet.decel).toBeLessThan(dry.decel);
    expect(wet.corner).toBeLessThan(dry.corner);
    for (const tune of [dry, wet]) {
      expect(Math.hypot(tune.decel, tune.corner)).toBeLessThan(
        9.81 * tune.grip,
      );
      expect(tune.omega).toBeGreaterThan(5);
      expect(tune.omega).toBeLessThan(19);
    }
  }
});

it("scales corner entry speed with actual connector curvature and road grip", () => {
  const sharp = road(3);
  const apex = cornerSpeed(sharp, false);
  expect(apex).toBeGreaterThan(2);
  expect(cornerSpeed(road(3, -1), false)).toBeCloseTo(apex);
  expect(cornerSpeed(road(6), false)).toBeCloseTo(Math.SQRT2 * apex);
  expect(cornerSpeed(sharp, true)).toBeLessThan(apex);
  expect(cornerSpeed({ ...sharp, kind: "tanker" }, false)).toBeLessThan(apex);
  expect(
    cornerSpeed({ ...sharp, edge: sharp.link, s: 0, turn: 0 }, false),
  ).toBe(apex);
  expect(cornerSpeed({ ...sharp, s: sharp.s - 5 }, false)).toBeGreaterThan(
    apex,
  );
  expect(
    cornerSpeed({ ...sharp, link: undefined, target: undefined }, false),
  ).toBe(0);
});

it("looks through a change of curvature even when endpoint headings agree", () => {
  const [edge, target, through] = network([
    [
      0,
      0,
      7,
      [
        [0, -100],
        [0, 0],
      ],
      [1],
    ],
    [
      0,
      0,
      7,
      [
        [2, 4],
        [2, 100],
      ],
      [],
    ],
    [
      0,
      0,
      7,
      [
        [0, 4],
        [0, 100],
      ],
      [],
    ],
  ]).edges;
  const rider = {
    ...road(4),
    edge,
    target,
    link: connect(edge, target),
    turn: 0,
  };
  expect(cornerSpeed(rider, false)).toBeLessThan(4.5);
  const straight = { ...rider, target: through, link: connect(edge, through) };
  expect(cornerSpeed(straight, false)).toBe(4.5);
});

it("budgets traction and power, preserving a braking reserve on saturated curves", () => {
  const r = road(4);
  expect(driveRate({ ...r, kind: "sport" }, 6, false)).toBeGreaterThan(
    driveRate({ ...r, kind: "bus" }, 6, false),
  );
  const laden = { ...r, kind: "minitruck" };
  expect(driveRate({ ...laden, speed: 8 }, 9, false)).toBeLessThan(
    driveRate(laden, 9, false),
  );
  const corner = { ...r, speed: 8, edge: r.link, s: 1 };
  const wet = driverLimits(r.kind, true);
  expect(driveRate(corner, 0, true)).toBeLessThan(wet.decel);
  expect(driveRate(corner, 0, true)).toBeGreaterThan(0);
  expect(driveRate({ ...r, speed: 8 }, 0, true)).toBe(wet.decel);
});
