import { expect, it, vi } from "vitest";
import { indexObstacles, type District } from "./obstacles";
import { walkWindow } from "./walk-window";
const ground = Array.from({ length: 129 }, () => Array<number>(129).fill(0));
const data: District = {
  ground,
  roads: [],
  buildings: [],
  water: [],
  trunks: [],
};
const home = indexObstacles(data);
it("waits for the full corner, shares colliders and evicts old cells", async () => {
  const load = vi.fn(
    async (x: number, y: number, _g: number[][], signal: AbortSignal) => {
      signal.throwIfAborted();
      return {
        ...data,
        trunks: [[4096 + Math.sign(x - 4096), 4096 + Math.sign(y - 4096)]],
      };
    },
  );
  const invalidate = vi.fn();
  const cells = walkWindow(home, ground, load, invalidate);
  cells.stream(4096, 4096);
  expect(cells.destination(4095.9, 4095.9)).toBeUndefined();
  await Promise.resolve();
  expect(cells.destination(4096, 4096)).toBeDefined();
  expect(cells.nearby(4096, 4096).size).toBe(4);
  cells.stream(4097, 4097);
  expect(load).toHaveBeenCalledTimes(4);
  cells.stream(0, 0);
  expect(cells.destination(0, 0)).toBe(home);
  expect(cells.nearby(4096, 4096).size).toBe(0);
  expect(load.mock.calls.every((call) => call[3].aborted)).toBe(true);
});
it("ignores stale responses and refuses the edge of coverage", async () => {
  const invalidate = vi.fn();
  const cells = walkWindow(home, ground, async () => data, invalidate);
  cells.stream(32767, 0);
  cells.clear();
  await Promise.resolve();
  expect(invalidate).toHaveBeenCalledTimes(1);
  expect(cells.destination(32767, 0)).toBeUndefined();
  cells.stream(32767, 0);
  await Promise.resolve();
  expect(cells.destination(32767, 0)).toBeDefined();
  expect(cells.destination(32767.9, 0)).toBeUndefined();
});
it("keeps a lake deep across a clipped edge and shallow at a real bank", () => {
  for (const sign of [-1, 1]) {
    const x = 4096 + sign * 50;
    const index = indexObstacles({
      ...data,
      regionalWater: true,
      water: [
        [
          [4096, 6950],
          [x, 6950],
          [x, 7050],
          [4096, 7050],
        ],
      ],
    });
    expect(index.surface(4096 + sign * 0.05, 6988)).toEqual({
      level: 0.14,
      depth: 1.45,
    });
    expect(index.surface(x - sign * 0.05, 6988).depth).toBeCloseTo(0.22);
  }
});
