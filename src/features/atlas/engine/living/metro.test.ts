import { it, expect } from "vitest";
import { readFileSync } from "node:fs";
import type { Deck } from "../navigation/viaduct";
import { railPath } from "./metro";
import { railService, trainAge } from "./rail-service";

const path = railPath(
  [
    [0, 0, 0],
    [0, 900, 4],
    [0, 2100, 6],
    [0, 2800, 0],
  ],
  [
    [1, 2100, 6, 0],
    [-1, 900, 4, 0],
  ],
);
it("orders platforms in travel direction, interpolates the grade and dwells at each platform", () => {
  expect(path.stops).toEqual([900, 2100]);
  expect(path.position(1500)).toEqual({ x: 0, y: 1500, z: 5 });
  for (const [i, s] of path.stops.entries()) {
    const arrival = path.lead - 24 + i * 130;
    expect(path.chainage(arrival - 1)).toBeLessThan(s);
    expect(path.chainage(arrival + 12)).toBe(s);
    expect(path.chainage(arrival + 24)).toBe(s);
    expect(path.chainage(arrival + 25)).toBeGreaterThan(s);
  }
});
it("respects the operating speed through both stations", () => {
  for (let i = 1; i < 310; i++) {
    const travel = path.chainage(i) - path.chainage(i - 1);
    expect(travel).toBeGreaterThanOrEqual(0);
    expect(travel).toBeLessThanOrEqual(16);
  }
});
it("runs off the end of the track instead of looping after twelve minutes", () => {
  expect(path.chainage(735)).toBeGreaterThan(path.length);
});

const route: Deck = JSON.parse(readFileSync("public/atlas/metro.json", "utf8"));
it.each([0, 1] as const)(
  "keeps the mapped train on track %i aligned with both departures",
  (direction) => {
    const actual = railPath(route.tracks[direction], route.stations);
    const ms = Date.parse(
      direction ? "2026-12-18T06:20:30+05:30" : "2026-12-18T06:10:30+05:30",
    );
    const service = railService(ms, "Calendar");
    if (!service) throw Error("Missing weekday service");
    const at = (seconds: number) => {
      const age = trainAge(
        service,
        ms + seconds * 1000,
        direction,
        actual.lead,
      );
      return age === undefined ? undefined : actual.chainage(age);
    };
    expect(at(-200)).toBeUndefined();
    expect(at(-25)).toBeLessThan(actual.stops[0]);
    expect(at(-12)).toBeCloseTo(actual.stops[0]);
    expect(at(0)).toBeCloseTo(actual.stops[0]);
    expect(at(1)).toBeGreaterThan(actual.stops[0]);
    expect(at(105)).toBeLessThan(actual.stops[1]);
    expect(at(106)).toBeCloseTo(actual.stops[1]);
    expect(at(130)).toBeCloseTo(actual.stops[1]);
    expect(at(131)).toBeGreaterThan(actual.stops[1]);
    expect(at(305)).toBeGreaterThan(actual.length);
    expect(at(-12)).toBeCloseTo(actual.stops[0]);
    // One model per direction suffices even at the minimum 5½-minute headway.
    expect(actual.chainage(330)).toBeGreaterThan(actual.length);
  },
);
