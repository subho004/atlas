import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { createCollision } from "./collision";
import { indexObstacles } from "./obstacles";

const panels: [number, number, number, number][] = JSON.parse(
  readFileSync("public/atlas/tiles/tileset.json", "utf8"),
).extras.shopLights;
const grid = Array.from({ length: 129 }, () => Array<number>(129).fill(0));

it("stops forward, diagonal and sprint approaches to ten actual display spans and lets the player back away", async () => {
  const samples = panels
    .toSorted(
      ([x, y], [a, b]) =>
        Math.hypot(x - 1287, y + 561) - Math.hypot(a - 1287, b + 561),
    )
    .slice(0, 10);
  const district = {
    ground: grid,
    trunks: [],
    buildings: [],
    water: [],
    roads: [],
    shops: samples,
  };
  const map = indexObstacles(district);
  const physics = await createCollision(map);
  try {
    for (const [cx, cy, u, v] of samples) {
      const length = Math.hypot(u, v),
        nx = v / length,
        ny = -u / length;
      for (const [speed, side] of [
        [2.2, 0],
        [2.2, 0.25],
        [5.5, 0],
      ]) {
        let x = cx + nx * 1.9,
          y = cy + ny * 1.9;
        const distance = () => (x - cx) * nx + (y - cy) * ny;
        for (let step = 0; step < Math.ceil((1.5 * 60) / speed); step++)
          ({ x, y } = physics.sweep(
            x,
            y,
            ((-nx - side * ny) * speed) / 60,
            ((-ny + side * nx) * speed) / 60,
          ));
        expect(distance()).toBeGreaterThan(1.16);
        expect(distance()).toBeLessThan(1.33);
        for (let i = 0; i < 8; i++)
          ({ x, y } = physics.sweep(x, y, 0.07 * nx, 0.07 * ny));
        expect(distance()).toBeGreaterThan(1.43);
      }
    }
  } finally {
    physics.destroy();
  }
});
