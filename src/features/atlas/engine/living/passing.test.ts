import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { indexObstacles } from "../navigation/obstacles";
import { network, type Network } from "./network";
import { spawn } from "./population";
import { simulation } from "./simulation";
import { schedule } from "./schedule";
import { overlaps, playerBox } from "./spacing";
import type { Frame } from "./types";

const frame: Frame = {
  x: 0,
  y: 0,
  heading: 0,
  height: 1.7,
  walk: true,
  manual: true,
  ms: Date.parse("2026-12-18T17:10:00+05:30"),
  profile: "Weekday",
  rain: false,
  density: 100,
  compact: false,
  eco: false,
  replay: 0,
};

function walker(graph: Network, edgeId: number, s: number, i = 0) {
  const edge = graph.edges[edgeId];
  return spawn(
    { edge, s, d: 0, seed: 37 + i, group: 0, member: 0, lane: 19 },
    schedule(frame),
    21 + i,
    graph,
    undefined,
    "casual",
  );
}

function setup(width = 2.5, kind = 1) {
  const graph = network([
    [
      kind,
      4,
      width,
      [
        [0, -12],
        [0, 15],
      ],
      [],
    ],
  ]);
  const sim = simulation(graph);
  const active = sim.advance(frame, 0).actors;
  active.length = 0;
  const actor = walker(graph, 0, 8);
  active.push(actor);
  return { sim, actor };
}

it("waits, passes a stationary player on one side and rejoins the original footpath", () => {
  const { sim, actor } = setup();
  let stopped = 0,
    closest = Infinity,
    maximum = 0;
  const player = playerBox(frame);
  for (let i = 0; i < 180; i++) {
    sim.advance(frame, 0.05);
    if (actor.speed < 0.075) stopped++;
    closest = Math.min(closest, Math.hypot(actor.x, actor.y));
    maximum = Math.max(maximum, actor.x);
    expect(overlaps(actor, player)).toBe(false);
    expect(Math.hypot(actor.x - actor.oldX, actor.y - actor.oldY)).toBeLessThan(
      0.12,
    );
    expect(actor.x).toBeGreaterThanOrEqual(0);
  }
  expect(stopped).toBeGreaterThanOrEqual(10);
  expect(stopped).toBeLessThan(35);
  expect(closest).toBeGreaterThan(0.7);
  expect(maximum).toBeGreaterThan(0.7);
  expect(actor.y).toBeGreaterThan(2);
  expect(actor.x).toBeCloseTo(0.272, 2);
});

it("lets the original pair through the Swabhiman Park join without turning back", () => {
  const sim = simulation(
    network(JSON.parse(readFileSync("public/atlas/life.json", "utf8"))),
  );
  const read = (name: string) =>
    JSON.parse(readFileSync("public/atlas/" + name + ".json", "utf8"));
  const { footBlocked } = indexObstacles({
    ...read("data"),
    trunks: read("tiles/trees"),
    poles: read("tiles/poles"),
    fixtures: read("tiles/fixtures"),
    deck: read("metro"),
  });
  const view = {
    ...frame,
    footBlocked,
    x: 43.80298948071464,
    y: -430.3145162798464,
  };
  const pair = sim
    .advance(view, 0)
    .actors.filter((a) => a.edge.id === 8266)
    .sort((a, b) => b.s - a.s)
    .slice(0, 2);
  expect(pair).toHaveLength(2);
  const player = playerBox(view);
  for (let i = 0; i < 300; i++) {
    sim.advance(view, 0.05);
    for (const a of pair) expect(overlaps(a, player)).toBe(false);
    expect(overlaps(pair[0], pair[1])).toBe(false);
  }
  expect(pair.map((a) => a.edge.id)).toEqual([8268, 8268]);
  expect(pair.every((a) => a.y < view.y - 1)).toBe(true);
});

it("keeps walking straight if the player steps away during the pause", () => {
  const { sim, actor } = setup();
  let moved = false;
  for (let i = 0; i < 180; i++) {
    if (actor.waiting > 0.2) moved = true;
    sim.advance(moved ? { ...frame, x: 2 } : frame, 0.05);
    expect(actor.pass).toBeUndefined();
    expect(Math.abs(actor.x)).toBeLessThan(0.3);
  }
  expect(moved).toBe(true);
  expect(actor.y).toBeGreaterThan(2);
});

it("finds the tighter free side of a 1.2 m verge when the player stands directly on the walking line", () => {
  const { sim, actor } = setup(1.2);
  const view = {
    ...frame,
    x: 0.272,
    footBlocked: (x: number, _y: number, r: number) => x < -0.62 + r,
  };
  let widest = 0;
  for (let i = 0; i < 200; i++) {
    sim.advance(view, 0.05);
    widest = Math.max(widest, actor.x);
    expect(overlaps(actor, playerBox(view))).toBe(false);
    expect(actor.x).toBeGreaterThan(-0.3);
  }
  expect(widest).toBeGreaterThan(0.94);
  expect(widest).toBeLessThanOrEqual(1);
  expect(actor.y).toBeGreaterThan(2);
});

it("uses the opposite shoulder if the first curves into a fixture", () => {
  const { sim, actor } = setup();
  const view = {
    ...frame,
    footBlocked: (x: number, y: number) => x > 0.5 && y > 0.35,
  };
  let min = 0;
  for (let i = 0; i < 200; i++) {
    sim.advance(view, 0.05);
    min = Math.min(min, actor.x);
    expect(overlaps(actor, playerBox(view))).toBe(false);
    expect(actor.x).toBeLessThan(0.5);
  }
  expect(min).toBeLessThan(-0.7);
  expect(actor.y).toBeGreaterThan(2);
});

it("refuses a blocked shoulder and retries when a gap opens", () => {
  const { sim, actor } = setup();
  let probes = 0;
  const view = {
    ...frame,
    footBlocked: (x: number) => {
      probes++;
      return Math.abs(x) > 0.45;
    },
  };
  for (let i = 0; i < 110 && actor.waiting < 1.8; i++) {
    sim.advance(view, 0.05);
    expect(actor.pass).toBeUndefined();
    expect(actor.y).toBeLessThan(-0.8);
  }
  expect(probes).toBeGreaterThan(0);
  for (let i = 0; i < 90; i++) sim.advance(frame, 0.05);
  expect(actor.y).toBeGreaterThan(1);
});

it("does not launch a sidewalk manoeuvre on a crossing", () => {
  const { sim, actor } = setup(3, 2);
  for (let i = 0; i < 140; i++) {
    sim.advance(frame, 0.05);
    expect(actor.pass).toBeUndefined();
    expect(overlaps(actor, playerBox(frame))).toBe(false);
  }
});

it.each([1, 2])(
  "shares one clear shoulder with %i northbound and one southbound walker",
  (count) => {
    const graph = network([
      [
        1,
        4,
        1.2,
        [
          [0, -20],
          [0, 20],
        ],
        [],
      ],
      [
        1,
        4,
        1.2,
        [
          [0, 20],
          [0, -20],
        ],
        [],
      ],
    ]);
    const sim = simulation(graph);
    const view = {
      ...frame,
      density: 0,
      footBlocked: (x: number, _y: number, r: number) => x < -0.62 + r,
    };
    const active = sim.advance(view, 0).actors;
    for (let i = 0; i < count; i++)
      active.push(walker(graph, 0, 16 - 1.2 * i, i));
    active.push(walker(graph, 1, 16, count));
    for (let i = 0; i < 280; i++) {
      sim.advance(view, 0.05);
      for (const a of active) {
        for (const b of active)
          if (b.id > a.id) expect(overlaps(a, b)).toBe(false);
        expect(overlaps(a, playerBox(view))).toBe(false);
        expect(a.x).toBeGreaterThan(-0.33);
      }
    }
    for (let i = 0; i < count; i++) expect(active[i].y).toBeGreaterThan(3);
    expect(active[count].y).toBeLessThan(-3);
  },
);

it("stops a player stepping into a passing walker without pinning the walker", () => {
  const { sim, actor } = setup(1.2);
  const view = {
    ...frame,
    footBlocked: (x: number, _y: number, r: number) => x < -0.62 + r,
  };
  let refused = 0;
  for (let i = 0; i < 280; i++) {
    if (i >= 94 && i <= 106) {
      const next = { x: view.x + 0.063, y: view.y };
      if (sim.blocks(view, next)) refused++;
      else view.x = next.x;
    }
    sim.advance(view, 0.05);
    expect(overlaps(actor, playerBox(view))).toBe(false);
  }
  expect(refused).toBeGreaterThan(0);
  expect(actor.y).toBeGreaterThan(3);
});

it("rounds a right angle clear of a player beyond the corner", () => {
  const intoCorner = [
    [0, -12],
    [0, -1.23],
  ];
  const exit = [
    [0, -1.23],
    [5, -1.23],
  ];
  const graph = network([
    [1, 0, 1.2, intoCorner, [1]],
    [1, 0, 1.2, exit, []],
  ]);
  const sim = simulation(graph);
  const view = { ...frame, density: 0 };
  const a = walker(graph, 0, 8);
  sim.advance(view, 0).actors.push(a);
  for (let i = 0; i < 125; i++) {
    sim.advance(view, 0.05);
    expect(a.waiting).toBeLessThan(0.5);
    expect(overlaps(a, playerBox(view))).toBe(false);
  }
  expect(a.edge.id).toBe(1);
  expect(a.x).toBeGreaterThan(1);
});
