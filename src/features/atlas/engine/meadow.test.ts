import * as C from "cesium";
import { expect, it } from "vitest";
import { lawn, clump } from "./understory";
import { blades, meadow } from "./meadow";
import { ground } from "./terrain";

const grid = Array.from({ length: 129 }, (_, y) =>
  Array.from({ length: 129 }, (_, x) => 0.2 * x + 0.46 * y),
);
const district: Parameters<typeof lawn>[0] = {
  parks: [
    [
      [-50, -50],
      [50, -50],
      [50, 50],
      [-50, 50],
    ],
  ],
  roads: [],
  water: [],
};

it("roots a mixture of low, spreading and seed-bearing grasses on the sloping terrain", () => {
  const plants = lawn(district)(0, 0);
  expect(new Set(plants.map((p) => p.kind))).toEqual(new Set([0, 1, 2]));
  const patch = blades(plants.slice(0, 64), grid, false);
  const { positions, st, indices } = patch;
  const verts = positions.length / 3;
  expect(verts).toBeLessThan(65535);
  expect(Math.max(...indices)).toBe(verts - 1);
  expect(st.length).toBe(verts * 2);
  for (let i = 0; i < verts; i += 5) {
    const j = i * 3;
    const x = (positions[j] + positions[j + 3]) / 2,
      y = (positions[j + 1] + positions[j + 4]) / 2;
    if (
      Math.abs(positions[j] - x) > 0.013 ||
      Math.abs(positions[j + 2] - ground(grid, x, y) - 0.007) > 1e-6
    )
      throw Error("Floating root");
    if (
      st[i * 2] !== 0 ||
      st[i * 2 + 2] !== 0 ||
      st[i * 2 + 4] <= 0 ||
      st[i * 2 + 8] <= st[i * 2 + 4]
    )
      throw Error("Unexpected blade bend weights");
  }
});

it("keeps root centres stable while reducing the number of blades in Eco", () => {
  const plants = [clump(-23, 4)];
  const dense = blades(plants, grid, false);
  const sparse = blades(plants, grid, true);
  expect(sparse.st.length).toBeLessThan(dense.st.length / 2);
  expect(sparse.st).toEqual(dense.st.slice(0, sparse.st.length));
  expect(sparse.positions).toEqual(blades(plants, grid, true).positions);
});

it("shares overlapping grass chunks, and releases them when leaving a park or ascending", () => {
  const primitives = new C.PrimitiveCollection();
  const scene = { primitives } as C.Scene;
  const update = meadow(C, scene, C.Matrix4.IDENTITY, grid, lawn(district));
  const frame = (x: number, active = true, eco = true) =>
    update(x, 0, active, 3, 1, [1, 1, 1], eco);
  const visit = (x: number, active = true, eco = true) => {
    for (let i = 0; i < 9; i++) frame(x, active, eco);
  };
  frame(1);
  expect(primitives.length).toBe(1);
  visit(1);
  expect(primitives.length).toBe(9);
  // Built nearest first: the centre, then its western neighbour.
  const early: C.Primitive = primitives.get(1);
  const middle: C.Primitive = primitives.get(0);
  visit(9);
  expect(early.isDestroyed()).toBe(true);
  expect(primitives.contains(middle)).toBe(true);
  expect(primitives.length).toBe(9);
  visit(9, true, false);
  expect(middle.isDestroyed()).toBe(true);
  expect(primitives.length).toBe(9);
  visit(1000);
  expect(primitives.length).toBe(0);
  visit(1);
  visit(1, false);
  expect(primitives.length).toBe(0);
  primitives.destroy();
});

it("uses the collision mask for both verge plants and park blades", () => {
  const plant = lawn(
    district,
    (x, y, margin) => x + margin >= 3 || y - margin <= -2,
  );
  const visible = plant(0, 0);
  expect(visible.length).toBeGreaterThan(0);
  expect(visible.every((p) => p.x < 2.61 && p.y > -1.61)).toBe(true);
  const site = plant.area(0, 0, 10);
  expect(site.clear(2.9, 0, 0.36)).toBe(false);
  expect(site.grass(3, 0)).toBeUndefined();
});
