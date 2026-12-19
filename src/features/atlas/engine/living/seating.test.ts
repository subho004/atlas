import { expect, it } from "vitest";
import { benches } from "./seating";
import { simulation } from "./simulation";
import { network } from "./network";
import { biped } from "./biped";
import { anchor } from "./support";
import type { Frame } from "./types";

const fixtures = [
  [1, 1, 0.94, 0, 0.26, 0.92],
  [4, 1, 0.43, 0, 0.22, 0.93],
];
const graph = network([
  [
    1,
    4,
    2,
    [
      [20, 2],
      [20, 10],
    ],
    [],
  ],
]);
const view: Frame = {
  x: 1,
  y: -4,
  walk: true,
  heading: 0,
  height: 1.7,
  ms: Date.parse("2026-12-18T17:10:00+05:30"),
  profile: "Weekday",
  density: 100,
  rain: false,
  eco: false,
  compact: false,
  replay: 0,
};
it("faces out over the front edge of a wooden seat, never onto a bin", () => {
  const entries = benches(fixtures);
  expect(entries).toHaveLength(1);
  let occupied = 0;
  for (let i = 0; i < 16; i++) {
    const sim = simulation(graph, fixtures);
    const camera = { ...view, ms: view.ms + 900000 * i };
    const users = sim.advance(camera, 0).actors.filter((a) => a.seated);
    if (!users.length) continue;
    const first = users[0],
      x = first.x;
    expect(Math.cos(first.yaw)).toBeCloseTo(-1, 5);
    expect(first.y).toBeLessThan(1);
    for (let j = 0; j < 80; j++) sim.advance(camera, 0.1);
    expect(first.x).toBe(x);
    expect(first.travel).toBe(0);
    expect(sim.blocks({ x, y: 0.1 }, { x, y: 0.5 })).toBe(true);
    occupied++;
  }
  expect(occupied).toBeGreaterThan(0);
  for (const changes of [{ rain: true }, { density: 0 }, { height: 250 }]) {
    const sim = simulation(graph, fixtures);
    expect(
      sim.advance({ ...view, ...changes }, 0).actors.some((a) => a.seated),
    ).toBe(false);
  }
});
it("keeps the pelvis at seat height and knees bent across different statures", () => {
  for (const scale of [0.89, 1, 1.1]) {
    const pose = biped(
      {
        x: 0,
        y: 0,
        z: 0,
        width: 1,
        scale,
        yaw: 0,
        id: 1,
        kind: "casual",
        travel: 0,
        speed: 0,
        seed: 78,
        turn: 0,
        seated: true,
      },
      [anchor(), anchor()],
      0,
      false,
    );
    expect(pose.hip * scale).toBeCloseTo(0.466 + 0.084 * scale, 3);
    expect(Math.abs(pose.left.knee)).toBeGreaterThan(1.15);
    expect(Math.abs(pose.left.knee)).toBeLessThan(1.96);
  }
});

it("reclaims distant seats during compact, Eco and time changes without replay", () => {
  const fixtures = Array.from({ length: 28 }, (_, i) => [
    i * 2,
    1,
    0.94,
    0,
    0.26,
    0.92,
  ]);
  const sim = simulation(graph, fixtures);
  const sitters = (f: Frame) =>
    sim.advance(f, 0).actors.filter((a) => a.seated);
  const nearest = sitters(view).sort((a, b) => a.x - b.x);
  expect(nearest).toHaveLength(8);
  const closest = nearest[0].id;
  expect(sitters({ ...view, compact: true })).toHaveLength(4);
  const eco = { ...view, compact: true, eco: true };
  const few = sitters(eco);
  expect(few).toHaveLength(2);
  expect(few.some((a) => a.id === closest)).toBe(true);
  expect(sitters({ ...eco, ms: view.ms + 6 * 3600000 })).toHaveLength(0);
});
