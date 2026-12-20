// @vitest-environment node
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { ground, attachTerrain } from "./terrain";

it("matches the district seam and samples independent elevations beyond it", () => {
  const grid = JSON.parse(
    readFileSync("public/atlas/data.json", "utf8"),
  ).ground;
  const bytes = new Uint8Array(readFileSync("public/atlas/regional-height.bin"))
    .buffer;
  expect(() => attachTerrain(grid, bytes.slice(2))).toThrow();
  attachTerrain(grid, bytes);
  for (let p = -2048; p <= 2048; p += 16)
    for (const sign of [-1, 1]) {
      expect(ground(grid, 2048.001 * sign, p)).toBeCloseTo(
        ground(grid, 2048 * sign, p),
        2,
      );
      expect(ground(grid, p, 2048.001 * sign)).toBeCloseTo(
        ground(grid, p, 2048 * sign),
        2,
      );
    }
  expect(ground(grid, 13000, 9100)).not.toEqual(ground(grid, 2048, 2048));
  expect(Number.isFinite(ground(grid, -22528, 24576))).toBe(true);
});
