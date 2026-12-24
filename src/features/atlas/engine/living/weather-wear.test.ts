import { expect, it } from "vitest";
import { network } from "./network";
import { outing } from "./outings";
import { distantLook, paintUmbrella } from "./pedestrian-sprites";
import { spawn } from "./population";
import type { Rider } from "./routing";
import { schedule } from "./schedule";
import { shelterOn } from "./shelter";
import { width, height } from "./sprite-painter";
import {
  carriesUmbrella,
  caughtOut,
  woolColour,
  umbrellaHand,
} from "./weather-wear";

const at = (rain: boolean) =>
  schedule({
    ms: Date.parse("2026-07-17T08:35+05:30"),
    rain,
    profile: "Weekday",
    density: 100,
  });
const graph = network([
  [
    1,
    0,
    1.5,
    [
      [0, 0],
      [0, 40],
    ],
    [],
  ],
  [
    1,
    0,
    1.5,
    [
      [20, 0],
      [20, 40],
    ],
    [],
  ],
]);
const shops = [[2, 30, 1, 0]] as [number, number, number, number][];
const seeds = Array.from({ length: 400 }, (_, i) => i);
const exposed = seeds.find((seed) => caughtOut(seed, "casual"))!;
const covered = seeds.find((seed) => carriesUmbrella(seed, "casual"))!;

function walker(id: number, seed: number): Rider {
  const a = spawn(
    { edge: graph.edges[0], s: 6, d: 1, lane: id, seed, group: 0, member: 0 },
    at(false),
    id,
    graph,
    undefined,
    "casual",
  );
  a.edge = graph.edges[0];
  a.s = 6;
  a.walkMate = undefined;
  return a;
}

it("hands most walkers an umbrella and leaves couriers and animals out", () => {
  const share = seeds.filter((s) => carriesUmbrella(s, "casual")).length / 400;
  expect(share).toBeGreaterThan(0.5);
  expect(share).toBeLessThan(0.75);
  for (const kind of ["delivery", "dog"]) {
    expect(seeds.some((s) => carriesUmbrella(s, kind))).toBe(false);
    expect(seeds.some((s) => caughtOut(s, kind))).toBe(false);
  }
});

it("shares umbrellas between both hands, clear of the shopping bag", () => {
  const left = seeds.filter((s) => umbrellaHand(s, "casual") === -1).length;
  expect(left / 400).toBeGreaterThan(0.4);
  expect(left / 400).toBeLessThan(0.6);
  expect(seeds.every((s) => umbrellaHand(s, "shopper") === -1)).toBe(true);
});

it("prefers a shopfront and ignores footways with no cover", () => {
  expect(shelterOn(graph.edges[0], shops)).toBeCloseTo(30);
  expect(shelterOn(graph.edges[1], shops)).toBeUndefined();
});

it("sends only the walker without an umbrella to wait until the rain stops", () => {
  const a = walker(1, exposed);
  const b = walker(2, covered);
  expect(outing(b, [], at(true), false, shops)).toBe(Infinity);
  expect(outing(a, [], at(true), false, shops)).toBeGreaterThan(0);
  expect(a.visit?.activity).toBe("shelter");
  a.s = a.visit!.stop;
  expect(outing(a, [], at(true), false, shops)).toBe(0);
  a.life += 600;
  expect(outing(a, [], at(true), false, shops)).toBe(0);
  expect(outing(a, [], at(false), false, shops)).toBe(Infinity);
  expect(a.visit).toBeUndefined();
});

it("queues the next arrival behind the first", () => {
  const first = walker(1, exposed);
  outing(first, [], at(true), false, shops);
  const second = walker(2, exposed);
  outing(second, [first], at(true), false, shops);
  expect(second.visit?.stop).toBeCloseTo(first.visit!.stop - 0.7);
});

it("dresses the distant crowd for winter and draws an umbrella", () => {
  const a = { ...walker(1, covered), winter: true };
  const rgb = [1, 3, 5].map((i) =>
    parseInt(woolColour(a.seed).slice(i, i + 2), 16),
  );
  expect(distantLook(a).top).toEqual(rgb);
  const pixels = new Uint8ClampedArray(width * height * 4);
  paintUmbrella(pixels);
  expect(pixels.some((v) => v > 0)).toBe(true);
});
