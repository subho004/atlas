import { ground } from "../terrain";
import * as C from "cesium";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { cityHorizon, probe, type Streetscape } from "./skyline";
import type { Actor } from "./types";
const block: Streetscape = {
  buildings: [
    {
      id: "a",
      flag: "",
      height: 16,
      ring: [
        [12, -4],
        [16, -4],
        [16, 4],
        [12, 4],
      ],
    },
  ],
  ground: Array.from({ length: 129 }, () => Array(129).fill(-3)),
  trunks: [[0, 12]],
  sizes: new Uint8Array([180, 50]),
};
it("reflects the mapped wall to the east and a tree to the north, relative to altitude", () => {
  const skyline = cityHorizon(block),
    values = new Float32Array(16);
  skyline({ x: 0, y: 0, z: -3 }, values);
  expect(values[0]).toBeCloseTo(0.779, 2);
  expect(values[4]).toBeLessThan(-0.49);
  expect(values[8]).toBe(0);
  skyline({ x: 0, y: 0, z: 14 }, values);
  expect(values.every((v) => v === 0)).toBe(true);
});
it("does not wrap across the district boundary or retain a reflection on slot reuse", () => {
  const sky = probe(C, cityHorizon(block));
  const car = { x: 0, y: 0, z: -3, id: 2, seed: 13 } as Actor;
  const initial = sky(car, 1)[0];
  expect(initial).toBeGreaterThan(0.7);
  expect(sky({ ...car, x: 2046 }, 1.01)[0]).toBeGreaterThan(0);
  expect(sky({ ...car, x: 2046, id: 3 }, 1.02)[0]).toBe(0);
});
it("reconstructs a finite, bounded skyline from the published HSR district", () => {
  const data = JSON.parse(readFileSync("public/atlas/data.json", "utf8"));
  const trunks = JSON.parse(
    readFileSync("public/atlas/tiles/trees.json", "utf8"),
  );
  const sizes = readFileSync("public/atlas/sizes.bin");
  const skyline = cityHorizon({ ...data, trunks, sizes });
  const values = new Float32Array(16);
  const [east, north, u, v] = JSON.parse(
    readFileSync("public/atlas/tiles/tileset.json", "utf8"),
  ).extras.shopLights[0];
  const x = east + v * 4,
    y = north - u * 4;
  skyline({ x, y, z: ground(data.ground, x, y) }, values);
  expect(values.every((v) => Number.isFinite(v) && Math.abs(v) <= 1)).toBe(
    true,
  );
  expect(values.some((v) => v !== 0)).toBe(true);
});
