import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { commuters } from "./commuters";
import { simulation } from "./simulation";
import { expect, it } from "vitest";
import { network, prepareNetwork } from "./network";
import { spawn } from "./population";
import { schedule } from "./schedule";
import { destinationOn } from "./destinations";
import {
  outing,
  walkTogether,
  activitySummary,
  type Activity,
} from "./outings";
import { respond } from "./encounters";
import { safeSpeed } from "./spacing";

const morning = schedule({
  ms: Date.parse("2026-12-18T08:35+05:30"),
  rain: false,
  profile: "Weekday",
  density: 100,
});
const graph = network([
  [
    1,
    0,
    1.5,
    [
      [-212, 40],
      [-212, 75],
    ],
    [1],
  ],
  [
    1,
    0,
    1.5,
    [
      [-212, 75],
      [-212, 95],
    ],
    [],
  ],
  [
    1,
    4,
    1.8,
    [
      [10, 0],
      [10, 35],
    ],
    [],
  ],
  [
    2,
    0,
    1.5,
    [
      [-212, 40],
      [-212, 75],
    ],
    [],
  ],
  [
    1,
    1,
    1.5,
    [
      [10, 50],
      [10, 85],
    ],
    [],
  ],
]);
function person(id: number, edge = 0, s = 6, kind = "casual") {
  const a = spawn(
    {
      edge: graph.edges[edge],
      s,
      d: 1,
      lane: id,
      seed: id,
      group: 0,
      member: 0,
    },
    morning,
    id,
    graph,
    undefined,
    kind,
  );
  a.life = 5;
  return a;
}
function willing(activity: Activity, edge = 0) {
  for (let i = 1; i <= 100; i++) {
    const a = person(i, edge);
    outing(a, [], morning, true);
    if (a.visit?.activity === activity) return a;
  }
  throw Error("No participant for " + activity);
}
it("projects HSR BDA arrivals onto the sidewalk and holds a spaced queue clear of crossings", () => {
  expect(destinationOn(graph.edges[0])).toMatchObject({
    x: -212,
    y: 59,
    purpose: "bus",
    s: 19,
  });
  expect(destinationOn(graph.edges[3])).toBeUndefined();
  const front = willing("bus");
  const next = person(front.seed, 0, 3);
  next.id = 101;
  outing(next, [front], morning, true);
  expect(next.visit?.stop).toBeCloseTo(18.06);
  next.s = 18.06;
  expect(outing(next, [front], morning, false)).toBe(0);
  next.speed = 0;
  expect(activitySummary([next], next)).toContain("at bus stops");
  expect(outing(next, [front], { ...morning, hour: 1 }, false)).toBe(Infinity);
  expect(next.visit).toBeUndefined();
});
it("eases into a phone photo in the park, cancels in rain and clears pooled state", () => {
  const a = willing("photo", 2);
  a.s = a.visit!.stop;
  a.speed = 0;
  outing(a, [], morning, false);
  for (let i = 0; i < 20; i++) respond(a, [], undefined, morning, 0.05);
  expect(a.cameraLift).toBeGreaterThan(0.9);
  outing(a, [], { ...morning, rain: true }, false);
  expect(a.visit).toBeUndefined();
  const reused = spawn(
    { edge: a.edge, s: 4, d: 0, lane: 2, seed: 77, group: 0, member: 0 },
    morning,
    188,
    graph,
    a,
    "runner",
  );
  expect(reused.cameraLift).toBe(0);
  expect(reused.considered).toBeUndefined();
});
it("ends browsing at closing and allows a walker to pass a waiting shopper", () => {
  const a = willing("shop", 4);
  a.s = a.visit!.stop;
  a.speed = 0;
  outing(a, [], morning, false);
  const behind = person(130, 4, a.s - 1.3);
  behind.y = a.y - 1.3;
  for (let i = 0; i < 14; i++)
    safeSpeed(behind, [a], undefined, 1.4, false, 0.05);
  expect(behind.lateral).toBeLessThan(-0.25);
  expect(outing(a, [], { ...morning, shops: false }, false)).toBe(Infinity);
});
it("creates a reciprocal conversation and releases the listener when the speaker leaves", () => {
  const b = person(301, 2, 8);
  b.group = 92;
  for (let i = 1; i < 100; i++) {
    const a = person(i, 2);
    a.group = b.group;
    outing(a, [b], morning, true);
    if (!a.visit) continue;
    expect(a.visit.partner).toBe(b.id);
    expect(b.visit?.partner).toBe(a.id);
    expect(outing(a, [], morning, false)).toBe(Infinity);
    expect(a.visit).toBeUndefined();
    return;
  }
  throw Error("no conversation");
});
it("keeps the person with a sniffing dog, releases on separation and never impedes a crossing", () => {
  const dog = person(501, 2, 9, "dog");
  const human = person(502, 2, 5);
  dog.walkMate = human.id;
  human.walkMate = dog.id;
  expect(walkTogether(dog, [human])).toBeLessThan(1);
  expect(walkTogether(human, [dog])).toBeGreaterThan(1);
  human.target = graph.edges[3];
  expect(walkTogether(human, [dog])).toBe(1);
  walkTogether(human, []);
  expect(human.walkMate).toBeUndefined();
});

it("rejects the far side of the HSR BDA road and retires its morning queue after the wait", () => {
  const g = network(JSON.parse(readFileSync("public/atlas/life.json", "utf8")));
  expect(destinationOn(g.edges[8182])?.purpose).not.toBe("bus");
  expect(destinationOn(g.edges[9856])?.purpose).toBe("bus");
  const view = {
    x: -212,
    y: 59,
    heading: 11,
    height: 1.7,
    walk: true,
    ms: Date.parse("2026-12-18T08:35+05:30"),
    profile: "Weekday" as const,
    rain: false,
    density: 100,
    compact: false,
    eco: false,
    replay: 0,
  };
  const sim = simulation(g);
  const waiting = new Set<number>();
  for (let i = 0; i < 150; i++) {
    const { actors } = sim.advance(view, 0.2);
    for (const a of actors)
      if (a.visit?.activity === "bus" && a.visit.stay === 0) {
        if (i < 40) waiting.add(a.id);
        if (i === 149) expect(waiting.has(a.id)).toBe(false);
      }
  }
  expect(waiting.size).toBeGreaterThan(0);
  expect(commuters(g, view, { ...morning, hour: 2 })).toHaveLength(0);
}, 15000);

it.each([
  ["Cubbon Park", -4854, 6864, undefined],
  ["Koramangala", -3114, 2169, undefined],
  ["MG Road", -3586, 6680, "metro"],
  ["Whitefield", 13178, 9036, "rail"],
] as const)(
  "checks mapped transport catchment around %s",
  async (_place, x, y, expected) => {
    const i = Math.floor(x / 2048),
      j = Math.floor(y / 2048);
    const rows: unknown = JSON.parse(
      gunzipSync(
        readFileSync("public/atlas/region-life/" + i + "_" + j + ".bin"),
      ).toString(),
    );
    const g = await prepareNetwork(rows, new AbortController().signal, {
      x: (i + 0.5) * 2048,
      y: (j + 0.5) * 2048,
    });
    const arrivals = commuters(g, { x, y }, morning);
    expect(arrivals[0]?.boarding?.purpose).toBe(expected);
    expect(arrivals.length).toBeLessThanOrEqual(8);
    for (const c of arrivals) {
      expect(c.edge.kind).toBe(1);
      expect(c.s).toBeLessThan(c.boarding!.s);
    }
  },
);

it("keeps loaded arms down and defers a shopper's stop until near the actual door", () => {
  for (let i = 1; i < 60; i++) {
    const loaded = person(i, 2, 7, "shopper");
    outing(loaded, [], morning, true);
    expect(loaded.visit).toBeUndefined();
  }
  const a = willing("shop", 4);
  a.visit = a.considered = undefined;
  a.target = { ...graph.edges[4], kind: 3 };
  outing(a, [], morning, true);
  expect(a.visit).toBeUndefined();
  a.s = a.edge.length - 8;
  outing(a, [], morning, true);
  expect(a.visit).toMatchObject({ stop: a.edge.length - 1.6 });
});

it("raises a hand only for a nearby auto and ends the wait when it pulls up", () => {
  const a = person(15, 4);
  a.visit = {
    activity: "auto",
    edge: a.edge,
    stop: a.s,
    stay: 0,
    until: a.life + 9,
  };
  a.speed = 0;
  const cab = person(16, 4);
  cab.motor = true;
  cab.x = a.x + 2;
  cab.kind = "taxi";
  cab.speed = 0.5;
  respond(a, [cab], undefined, morning, 0.05);
  expect(a.hail).toBe(0);
  cab.kind = "auto";
  for (let i = 0; i < 18; i++) respond(a, [cab], undefined, morning, 0.05);
  expect(a.hail).toBeGreaterThan(0.9);
  cab.speed = 0;
  expect(outing(a, [cab], morning, false)).toBe(Infinity);
  expect(a.visit).toBeUndefined();
});

it("schedules exercise in dry park conditions and releases the pose in rain", () => {
  const a = willing("stretch", 2);
  a.s = a.visit!.stop;
  a.speed = 0;
  outing(a, [], morning, false);
  for (let i = 0; i < 18; i++) respond(a, [], undefined, morning, 0.05);
  expect(a.stretch).toBeGreaterThan(0.5);
  const wet = { ...morning, rain: true };
  outing(a, [], wet, false);
  for (let i = 0; i < 30; i++) respond(a, [], undefined, wet, 0.05);
  expect(a.stretch).toBeLessThan(0.03);
});
