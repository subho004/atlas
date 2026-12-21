// @vitest-environment node
import { loadDistrict } from "../../data";
import { cellKey, inDistrict } from "../../coverage";
import { loadWalkCell } from "../navigation/regional-walk";
import { indexObstacles } from "../navigation/obstacles";
import { viaduct } from "../navigation/viaduct";
import { streetSites } from "../street-detail-sites";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { expect, it, vi, afterEach } from "vitest";
import { cityRoute, cityPickup } from "./city-route";
import { parseRoads, locate, search } from "./city-route-graph";
const bytes = readFileSync("public/atlas/auto-roads.bin");
const signal = new AbortController().signal;
const roads = parseRoads(new Uint8Array(gunzipSync(bytes)).buffer);
const pairs = [
  [-3445.93, 186.32, 13178.01, 9036.34],
  [-2026.22, 2895.89, 2652.72, -7695.01],
  [1085.28, 6088.67, -5094.14, 13609.84],
  [-6443.27, 380.41, -5177.58, 20931.06],
  [1046.22, -402.62, -4522.86, 6845.3],
  [-7107.5, 9043.82, 13178.01, 9036.34],
];
afterEach(() => vi.unstubAllGlobals());
it.each(pairs)(
  "serves the audit pair from %d,%d in both directions",
  async (x, y, u, v) => {
    const a = locate(roads, { x, y })!,
      b = locate(roads, { x: u, y: v })!;
    const gap = Math.max(
      Math.hypot(a.x - x, a.y - y),
      Math.hypot(b.x - u, b.y - v),
    );
    expect(gap).toBeLessThan(190);
    for (const [start, end] of [
      [a, b],
      [b, a],
    ]) {
      const path = (await search(roads, start, end, signal))!;
      expect(path[0]).toEqual(start);
      expect(path.at(-1)).toEqual(end);
      const length = path
        .slice(1)
        .reduce(
          (d, p, i) => d + Math.hypot(path[i].x - p.x, path[i].y - p.y),
          0,
        );
      expect(length).toBeGreaterThan(
        Math.hypot(start.x - end.x, start.y - end.y) - 0.01,
      );
      expect(length).toBeLessThan(48000);
    }
  },
);
it("projects a pickup to an oriented lane, shares the release and rejects stale requests", async () => {
  const fetchRoads = vi.fn(async () => new Response(new Uint8Array(bytes)));
  vi.stubGlobal("fetch", fetchRoads);
  const pickup = (await cityPickup({ x: 1046.22, y: -402.62 }, signal))!;
  const path = (await cityRoute(pickup, { x: -4522.86, y: 6845.3 }, signal))!;
  expect(path[0]).toMatchObject(pickup);
  expect(await cityPickup({ x: 1e6, y: 0 }, signal)).toBeUndefined();
  expect(fetchRoads).toHaveBeenCalledTimes(1);
  await expect(cityPickup(pickup, AbortSignal.abort())).rejects.toThrow();
});
it("rejects an invalid road release", () => {
  expect(() => parseRoads(new ArrayBuffer(12))).toThrow();
});

it("follows the left lane around a one-way block instead of reversing", async () => {
  const square = parseRoads(
    Uint32Array.from([
      0x41555431,
      4,
      4,
      0,
      0,
      10000,
      0,
      10000,
      10000,
      0,
      10000,
      0,
      1,
      2,
      3,
      4,
      ...[1, 2, 3, 0].map((i) => i | (56 << 24)),
    ]).buffer,
  );
  const origin = locate(square, { x: 75, y: 0 })!;
  expect(origin.y).toBeCloseTo(1.1);
  const goal = locate(square, { x: 25, y: 0 })!;
  const trip = (await search(square, origin, goal, signal))!;
  expect(trip.length).toBe(6);
  expect(Math.max(...trip.map((p) => p.y))).toBeCloseTo(99.45);
  expect(await search(square, goal, origin, signal)).toHaveLength(2);
});

it("uses a nearby drop-off across the cell boundary instead of circling the one-way carriageway", async () => {
  vi.stubGlobal("fetch", async () => new Response(new Uint8Array(bytes)));
  const start = (await cityPickup({ x: -10373, y: 4070 }, signal))!;
  const end = { x: -10377.51, y: 4214.28 };
  const path = (await cityRoute(start, end, signal))!;
  const length = path
    .slice(1)
    .reduce((d, p, i) => d + Math.hypot(path[i].x - p.x, path[i].y - p.y), 0);
  const last = path.at(-1)!;
  expect(length).toBeLessThan(350);
  expect(Math.hypot(last.x - end.x, last.y - end.y)).toBeLessThan(18);
});

it("finds another free position on a lane when the nearest pickup is blocked", async () => {
  vi.stubGlobal("fetch", async () => new Response(new Uint8Array(bytes)));
  const p = { x: -10373, y: 4070 };
  const candidate = await cityPickup(
    p,
    signal,
    (x, y) => Math.hypot(p.x - x, p.y - y) > 6,
  );
  expect(candidate).toBeDefined();
  expect(Math.hypot(candidate!.x - p.x, candidate!.y - p.y)).toBeGreaterThan(6);
  expect(await cityPickup(p, signal, () => false)).toBeUndefined();
});

it("keeps the 12 passenger routes clear of buildings, parked cars, piers and generated roadside obstacles", async () => {
  vi.stubGlobal(
    "fetch",
    async (url: string) =>
      new Response(new Uint8Array(readFileSync("public" + url))),
  );
  const district = await loadDistrict(signal);
  const home = indexObstacles({ ...district, deck: await viaduct(signal) });
  const cells = new Map<string, number[]>();
  for (const [x, y, u, v] of pairs) {
    for (const [a, b] of [
      [
        { x, y },
        { x: u, y: v },
      ],
      [
        { x: u, y: v },
        { x, y },
      ],
    ]) {
      const path = await cityRoute(a, b, signal);
      if (!path) throw Error("No connected route");
      for (let i = 1; i < path.length; i++) {
        const p = path[i - 1],
          q = path[i],
          steps = Math.ceil(Math.hypot(p.x - q.x, p.y - q.y) / 0.2);
        for (let j = 0; j <= steps && steps > 0; j++) {
          const x = p.x + ((q.x - p.x) * j) / steps,
            y = p.y + ((q.y - p.y) * j) / steps;
          const k = inDistrict(x, y) ? "hsr" : cellKey(x, y);
          let points = cells.get(k);
          if (!points) cells.set(k, (points = []));
          points.push(x, y);
        }
      }
    }
  }
  for (const [k, points] of cells) {
    let index = home;
    if (k !== "hsr") {
      const cell = await loadWalkCell(
        points[0],
        points[1],
        district.ground,
        signal,
      );
      const { poles, trees } = streetSites(cell);
      index = indexObstacles({
        ...cell,
        poles,
        trunks: [...cell.trunks, ...trees],
      });
    }
    for (let i = 0; i < points.length; i += 2)
      if (index.obstructed(points[i], points[i + 1], 0.62))
        throw Error(
          `Blocked auto lane in ${k} at ${points[i]},${points[i + 1]}`,
        );
  }
}, 90000);
