// @vitest-environment node
import { readFileSync } from "node:fs";
import { afterEach, expect, it, vi } from "vitest";
import { walkViews } from "../../walk-views";
import { hire } from "./city-drive";
import { cityPickup, cityRoute } from "./city-route";
import { at, distance, network } from "./network";
import { planTrip, reachableStops } from "./trip";
import { dropOff } from "../navigation/passenger-access";
import { loadDistrict } from "../../data";
import { viaduct } from "../navigation/viaduct";
import { indexObstacles } from "../navigation/obstacles";
import { destinationExit, kerbExit } from "../navigation/kerb-exit";
import { clearOfPaint, stopRadius } from "./stop-clearance";
import zones from "./painted-crossings.json";

const signal = new AbortController().signal;
const goal = { x: -1026.48, y: -1129.6 }; // Stanza Living Bilbao House
const service = walkViews[0];

function useAtlasData() {
  vi.stubGlobal(
    "fetch",
    async (url: string) =>
      new Response(new Uint8Array(readFileSync("public" + url))),
  );
}
afterEach(() => vi.unstubAllGlobals());

it("keeps the hailed Service Road auto clear of the Bilbao House zebra", async () => {
  useAtlasData();
  const pickup = await cityPickup(service, signal);
  if (!pickup) throw Error("Missing Service Road pickup");
  const path = await cityRoute(pickup, goal, signal);
  const stop = path?.at(-1);
  if (!stop) throw Error("Missing Service Road route");
  // A 2.55 m stripe spans the road, the auto extends 1.39 m each way.
  const along = (stop.x + 1028.363) * -0.50597 + (stop.y + 1132.256) * 0.86255;
  expect(Math.abs(along)).toBeGreaterThan(2.665);
  expect(distance(stop, goal)).toBeLessThan(18);
});

it("offsets suggested and selected local stops on a painted section", () => {
  const x = -1028.363,
    y = -1132.256;
  const point = (d: number) => [x - 0.50597 * d, y + 0.86255 * d];
  const street = network([[0, 0, 7, [point(-65), point(65)], []]]);
  const car = hire({ ...at(street.edges[0], 0), heading: 0 });
  car.edge = street.edges[0];
  const nearby = reachableStops(street, car);
  const trip = planTrip(street, car, { x, y });
  if (!trip) throw Error("No local kerb");
  expect(trip.gap).toBeGreaterThan(2.665);
  expect(trip.gap).toBeLessThan(10);
  expect(nearby.length).toBeGreaterThan(0);
  for (const stop of nearby)
    expect(distance(stop, { x, y })).toBeGreaterThan(2.665);
});

it("offers a clear dismount at twenty different dense HSR crossings plus the audited route", async () => {
  useAtlasData();
  const district = await loadDistrict(signal);
  const home = indexObstacles({ ...district, deck: await viaduct(signal) });
  const access = { at: () => home, streets: () => home, ready: () => true };
  const pickup = await cityPickup(service, signal);
  if (!pickup) throw Error("Cannot hail");
  const pins = zones
    .filter(([x, y]) => Math.abs(x) < 85000 && Math.abs(y) < 85000)
    .slice(0, 200)
    .filter((_, i) => i % 10 === 0)
    .map(([x, y]) => ({ x: x / 100, y: y / 100 }));
  expect(pins.length).toEqual(20);
  for (const pin of [goal, { x: -1560.71, y: -252.63 }, ...pins]) {
    const path = await cityRoute(pickup, pin, signal, (p) =>
      destinationExit(access, p, signal),
    );
    const stop = path?.at(-1),
      last = path?.at(-2);
    if (!stop || !last)
      throw Error("No connected exit at " + JSON.stringify(pin));
    const gap = distance(pin, stop);
    expect(gap).toBeLessThan(48);
    expect(clearOfPaint(stop.x, stop.y, stopRadius(hire(pickup)))).toBe(true);
    const yaw = Math.atan2(last.x - stop.x, stop.y - last.y);
    expect(
      kerbExit(home, stop.x, stop.y, yaw),
      JSON.stringify({ pin, stop, yaw }),
    ).toBeDefined();
  }
}, 30000);

it("rejects inaccessible stops without silently routing to the blocked projection", async () => {
  useAtlasData();
  expect(
    await cityRoute(service, goal, signal, async () => () => false),
  ).toBeUndefined();
});

it("checks a distant Whitefield verge without replacing the active walk cell", async () => {
  useAtlasData();
  const refresh = vi.fn(() => true);
  const access = {
    at: () => undefined,
    streets: () => {
      throw Error("Must not use origin cell");
    },
    ready: refresh,
    ground: Array.from({ length: 129 }, () => Array(129).fill(0)),
  };
  const path = await cityRoute(
    { x: -3445.93, y: 186.32 },
    { x: 13178.01, y: 9036.34 },
    signal,
    (p) => destinationExit(access, p, signal),
  );
  expect(path?.at(-1)?.x).toBeGreaterThan(13000);
  expect(refresh).not.toHaveBeenCalled();
}, 15000);

it("does not unload across an intervening wall", () => {
  const home = indexObstacles({
    buildings: [
      {
        height: 5,
        ring: [
          [-2, 10],
          [-2.2, 10],
          [-2.2, 20],
          [-2, 20],
        ],
      },
    ],
    roads: [
      {
        width: 6,
        line: [
          [0, 0],
          [0, 40],
        ],
      },
    ],
    water: [],
    trunks: [],
    ground: Array.from({ length: 129 }, () => Array(129).fill(0)),
  });
  expect(kerbExit(home, 0, 15, 0)).toBeUndefined();
  expect(kerbExit(home, 0, 15, Math.PI)?.x).toBeGreaterThan(3);
  const car = { x: 0, y: 15 };
  const origin = { x: 4, y: 15 };
  expect(dropOff(car, origin, home, undefined, () => false, 0)).toBeUndefined();
  expect(
    dropOff(car, origin, home, undefined, () => false, Math.PI)?.x,
  ).toBeGreaterThan(3);
  expect(
    dropOff(car, origin, home, undefined, () => true, Math.PI),
  ).toBeUndefined();
});

it("finds a verge on the other side of the HSR seam with the destination cell initially unloaded", async () => {
  useAtlasData();
  const ground = Array.from({ length: 129 }, () => Array(129).fill(0));
  const home = indexObstacles({
    ground,
    roads: [],
    water: [],
    trunks: [],
    buildings: [],
  });
  const access = {
    at: ({ x, y }: { x: number; y: number }) =>
      Math.max(Math.abs(x), Math.abs(y)) < 2047.6 ? home : undefined,
    streets: () => home,
    ready: () => true,
    ground,
  };
  const seam = { x: 2047.9, y: 607.31 };
  const exit = await destinationExit(access, seam, signal);
  expect(exit(2043, 607, 0)).toBe(true);
  const path = await cityRoute(service, seam, signal, (p) =>
    p.x <= 2048
      ? Promise.resolve(() => false)
      : destinationExit(access, p, signal),
  );
  expect(path?.at(-1)?.x).toBeGreaterThan(2048);
}, 15000);

it("refuses a blocked passage even when the landing itself is free", () => {
  const home = indexObstacles({
    ground: Array.from({ length: 129 }, () => Array(129).fill(0)),
    roads: [
      {
        width: 6,
        line: [
          [0, 0],
          [0, 30],
        ],
      },
    ],
    water: [],
    trunks: [],
    buildings: [],
  });
  const car = { x: 0, y: 20 };
  const alternate = kerbExit(
    home,
    car.x,
    car.y,
    0,
    ({ x, y }) => x < -2 && Math.abs(y - 20) < 0.65,
  );
  expect(alternate?.x).toBeLessThan(-3);
  expect(Math.abs((alternate?.y ?? 20) - 20)).toBeGreaterThan(0.65);
  expect(
    dropOff(car, car, home, undefined, (p) => Math.abs(p.x + 1) < 0.25, 0),
  ).toBeUndefined();
});
