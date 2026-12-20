import { streetHeading } from "./landing";
import { gzipSync } from "node:zlib";
import { afterEach, expect, it, vi } from "vitest";
import { createNavigation } from "./index";
import { loadWalkCell } from "./regional-walk";

const ground = Array.from({ length: 129 }, () => Array<number>(129).fill(0));
const district = {
  ground,
  roads: [
    {
      line: [
        [-10, 0],
        [10, 0],
      ],
    },
  ],
  water: [],
  buildings: [],
  trunks: [],
};
const cell = {
  roads: [
    [
      2,
      [
        [4200, 3000],
        [6060, 3000],
      ],
      "unknown",
    ],
  ],
  buildings: [
    [
      14,
      [
        [4490, 3002],
        [4510, 3002],
        [4510, 3010],
        [4490, 3010],
      ],
    ],
  ],
  trunks: [],
  water: [],
};
function response(data: unknown) {
  return new Response(new Uint8Array(gzipSync(JSON.stringify(data))));
}
function navigation() {
  return createNavigation(
    document.createElement("canvas"),
    district,
    { x: 4500, y: 2950, altitude: 50, pitch: -45, heading: 0 },
    undefined,
    undefined,
    loadWalkCell,
  );
}
afterEach(() => vi.unstubAllGlobals());
it("streams only the active walk cell and reuses the Rapier sweep on a return to HSR", async () => {
  const fetch = vi.fn(async () => response(cell));
  vi.stubGlobal("fetch", fetch);
  const nav = navigation();
  try {
    expect(fetch).not.toHaveBeenCalled();
    await nav.mode(true);
    expect(fetch).toHaveBeenCalledWith(
      "/atlas/obstacles/2_1.bin",
      expect.anything(),
    );
    for (let i = 0; i < 15; i++) nav.update(0.1);
    expect(nav.update(0)).toMatchObject({ x: 4500, y: 3000 });
    expect(nav.update(0).heading).toBe(90);
    nav.move(-1, 0);
    for (let i = 0; i < 15; i++) nav.update(0.1);
    expect(nav.update(0).y).toBeCloseTo(3001.63, 1);
    expect(() => nav.go(7000, 3000)).toThrow();
    nav.go(0, 0);
    expect(nav.update(0)).toMatchObject({ x: 0, y: 0 });
    nav.move(0, 1);
    expect(nav.update(0.1).y).toBeGreaterThan(0);
  } finally {
    nav.destroy();
  }
});
it("rejects malformed or misplaced cells and retries without switching to Walk on failure", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValueOnce(response({ ...cell, trunks: [[0, 0]] }))
      .mockResolvedValueOnce(response({ ...cell, roads: [] }))
      .mockResolvedValueOnce(response(cell)),
  );
  const nav = navigation();
  try {
    await expect(nav.mode(true)).rejects.toThrow();
    await expect(nav.mode(true)).rejects.toThrow(/landing/);
    expect(nav.update(0).z).toBe(50);
    await nav.mode(true);
    for (let i = 0; i < 15; i++) nav.update(0.1);
    await nav.mode(false);
    for (let i = 0; i < 15; i++) nav.update(0.1);
    expect(nav.update(0).x).toBe(4160);
  } finally {
    nav.destroy();
  }
});
it("faces along a clear street instead of the wall beside the landing", () => {
  expect(streetHeading({ x: 0, y: 0 }, 0, (_, y) => Math.abs(y) > 1)).toBe(90);
});

it("releases a failed landing's cell and aborts the active cell on departure", async () => {
  const signals: AbortSignal[] = [];
  vi.stubGlobal(
    "fetch",
    async (_url: string, { signal }: { signal: AbortSignal }) => {
      signals.push(signal);
      return response(signals.length === 1 ? { ...cell, roads: [] } : cell);
    },
  );
  const nav = navigation();
  try {
    await expect(nav.mode(true)).rejects.toThrow(/landing/);
    expect(signals[0].aborted).toBe(true);
    await nav.mode(true);
    expect(signals[1].aborted).toBe(false);
    await nav.mode(false);
    expect(signals[1].aborted).toBe(true);
  } finally {
    nav.destroy();
  }
});
