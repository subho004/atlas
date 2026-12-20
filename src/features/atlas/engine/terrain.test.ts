// @vitest-environment node
import { gunzipSync } from "node:zlib";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { ground, attachTerrain } from "./terrain";

it("matches the district seam and samples independent elevations beyond it", () => {
  const grid = JSON.parse(
    readFileSync("public/atlas/data.json", "utf8"),
  ).ground;
  const bytes = new Uint8Array(
    gunzipSync(readFileSync("public/atlas/regional-height.bin")),
  ).buffer;
  expect(() => attachTerrain(grid, bytes.slice(2))).toThrow();
  attachTerrain(grid, bytes);
  for (let p = -2048; p <= 2048; p += 16)
    for (const sign of [-1, 1]) {
      // Half a two-centimetre quantisation step plus one millimetre of travel.
      expect(
        Math.abs(
          ground(grid, 2048.001 * sign, p) - ground(grid, 2048 * sign, p),
        ),
      ).toBeLessThan(0.011);
      expect(
        Math.abs(
          ground(grid, p, 2048.001 * sign) - ground(grid, p, 2048 * sign),
        ),
      ).toBeLessThan(0.011);
    }
  expect(ground(grid, 13000, 9100)).not.toEqual(ground(grid, 2048, 2048));
  expect(Number.isFinite(ground(grid, -22528, 24576))).toBe(true);
});
