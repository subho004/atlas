import { gzipSync } from "node:zlib";
import * as C from "cesium";
import { it, expect, vi, afterEach } from "vitest";
import { streetDetail, furnish } from "./street-detail";
import { streetSites, siteAt, roadAt } from "./street-detail-sites";
import { indexObstacles } from "./navigation/obstacles";
import type { District } from "./navigation/obstacles";
const grid = Array.from({ length: 129 }, () => Array<number>(129).fill(0));
const data: District = {
  ground: grid,
  water: [],
  trunks: [[18, 21]],
  roads: [
    {
      width: 8,
      line: [
        [1, 15],
        [80, 15],
      ],
    },
    {
      width: 6,
      line: [
        [40, 1],
        [40, 32],
      ],
    },
  ],
  buildings: [
    {
      height: 15,
      ring: [
        [7, 22],
        [25, 22],
        [25, 30],
        [7, 30],
      ],
    },
  ],
};
afterEach(() => vi.unstubAllGlobals());
it("reserves junctions, registers poles in the collision index and respects water", () => {
  const { sites, poles } = streetSites(data);
  expect(poles).toHaveLength(2);
  const index = indexObstacles({ ...data, poles });
  for (const [x, y] of poles) {
    const site = siteAt(sites, x, y);
    if (!site) throw Error("Lost pole");
    expect(roadAt(site.axes, x, y)).toBe(false);
    expect(index.obstructed(x, y, 0.2)).toBe(true);
  }
  expect(
    streetSites({
      ...data,
      water: [
        [
          [0, 0],
          [81, 0],
          [81, 40],
          [0, 40],
        ],
      ],
    }).poles,
  ).toEqual([]);
});
it("builds finite, repeatable nearby geometry and reduces detail in Eco", () => {
  const { sites } = streetSites(data);
  const mesh = furnish(sites, 0, 0, grid, false);
  const eco = furnish(sites, 0, 0, grid, true);
  if (!mesh || !eco) throw Error("Missing street geometry");
  expect(mesh.indices.length).toBeGreaterThan(eco.indices.length);
  expect(mesh.xyz.every(Number.isFinite)).toBe(true);
  expect(mesh.indices.every((i) => i < mesh.xyz.length / 3)).toBe(true);
  expect(mesh.rgb.length * 3).toBe(mesh.xyz.length * 4);
  expect(mesh.xyz.some((v, i) => i % 3 === 2 && v > 7)).toBe(true);
  expect(furnish(sites, 0, 0, grid, false)?.xyz).toEqual(mesh.xyz);
  expect(furnish(sites, 33, 33, grid, false)).toBeUndefined();
});
it("reuses the Walk response and frees WebGL chunks on eviction and exit", async () => {
  const response = {
    buildings: [],
    roads: [
      [
        8,
        [
          [4100, 29],
          [5400, 29],
        ],
        "secondary",
      ],
    ],
    water: [],
    trunks: [],
  };
  const fetch = vi.fn(
    async () =>
      new Response(new Uint8Array(gzipSync(JSON.stringify(response)))),
  );
  vi.stubGlobal("fetch", fetch);
  const primitives = new C.PrimitiveCollection();
  const detail = streetDetail(
    C,
    { primitives } as C.Scene,
    C.Matrix4.IDENTITY,
    grid,
  );
  const controller = new AbortController();
  const state = {
    x: 4200,
    y: 25,
    eco: false,
    rain: false,
    compact: false,
    walk: true,
  };
  await detail.load(state.x, state.y, grid, controller.signal);
  for (let i = 0; i < 24; i++) detail.update(state);
  expect(primitives.length).toBeGreaterThan(0);
  expect(primitives.length).toBeLessThanOrEqual(25);
  expect(fetch).toHaveBeenCalledTimes(1);
  detail.update({ ...state, walk: false });
  expect(primitives.length).toBe(0);
  detail.update(state);
  expect(primitives.length).toBeGreaterThan(0);
  controller.abort();
  detail.update(state);
  expect(primitives.length).toBe(0);
  detail.destroy();
  primitives.destroy();
});
