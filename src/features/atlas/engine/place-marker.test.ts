import { expect, it } from "vitest";
import { projectedBounds } from "./place-marker";
it("limits the projected camera footprint to the mapped scene", () => {
  const rays = [
    { x: -0.5, y: -0.5, z: -0.5 },
    { x: 0.5, y: 0.5, z: -0.5 },
  ];
  expect(projectedBounds(2000, 10, 100, rays)).toEqual([1900, -90, 2100, 110]);
  expect(projectedBounds(0, 0, 2, [...rays, { x: 0, y: 1, z: 0 }])).toEqual([
    -2, -2, 2, 350,
  ]);
  expect(projectedBounds(5000, 0, 20, rays)).toEqual([4980, -20, 5020, 20]);
  expect(projectedBounds(50000, 0, 20, rays)).toBeUndefined();
});
