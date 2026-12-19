import { expect, it } from "vitest";
import { indexObstacles } from "./obstacles";

const district = {
  ground: Array.from({ length: 129 }, () => Array<number>(129).fill(1)),
  trunks: [[0, 0]],
  poles: [[128, 64]],
  buildings: [],
  water: [],
  roads: [
    {
      line: [
        [126, 64],
        [130, 64],
      ],
    },
    {
      line: [
        [126, 65],
        [130, 65],
      ],
    },
  ],
};

it("keeps poles and trunks in both walking and flight queries without a combined copy", () => {
  const map = indexObstacles(district);
  expect(map.clearance(128, 64, 0)).toBe(11);
  expect(map.clearance(0, 0, 0)).toBe(11);
  expect(map.nearby(128, 64).size).toBe(1);
  expect(map.spawn(128, 64)).toEqual({ x: 128, y: 65 });
});

it("preserves rotated fixture corners, rounded clearance radii and duplicate-free local polygons", () => {
  const map = indexObstacles({
    ...district,
    trunks: [],
    poles: [],
    fixtures: [[64, 64, 3, 4, 5, 2]],
  });
  expect(map.clearance(64, 64, 0)).toBe(3);
  expect(map.clearance(71.2, 65, 0.19)).toBe(-Infinity);
  expect(map.clearance(71.2, 65, 0.21)).toBe(3);
  expect([...map.nearby(64, 64)]).toEqual([
    {
      top: 3,
      ring: [
        [63, 71],
        [57, 63],
        [65, 57],
        [71, 65],
      ],
    },
  ]);
  expect(map.nearby(256, 256).size).toBe(0);
});

it("lands on a clear verge outside both traffic lanes at a junction", () => {
  const map = indexObstacles({
    ...district,
    roads: [
      {
        line: [
          [-50, 0],
          [50, 0],
        ],
        width: 7,
      },
      {
        line: [
          [0, -50],
          [0, 50],
        ],
        width: 8,
      },
    ],
  });
  const p = map.spawn(0, 0);
  expect(Math.abs(p.x)).toBeGreaterThan(4.25);
  expect(Math.abs(p.y)).toBeGreaterThan(3.75);
  expect(Math.hypot(p.x, p.y)).toBeLessThan(8);
  expect(map.spawn(10, 4.4)).toEqual({ x: 10, y: 4.4 });
});

it("preserves pedestrian paths and chooses the unobstructed side of a street", () => {
  const map = indexObstacles({
    ...district,
    trunks: [[10, 4]],
    roads: [
      {
        line: [
          [0, 0],
          [25, 0],
        ],
        width: 7,
      },
      {
        line: [
          [30, 30],
          [60, 30],
        ],
        width: 1.8,
      },
    ],
  });
  expect(map.spawn(10, 0).y).toBeLessThan(-3.75);
  expect(map.spawn(44, 33)).toEqual({ x: 44, y: 30 });
});

it("keeps sidewalk detours off streets and out of fixtures and water across cells", () => {
  const map = indexObstacles({
    ...district,
    fixtures: [[75, 22, 0.3, 0, 0.4, 1]],
    water: [
      [
        [88, 20],
        [92, 20],
        [92, 25],
        [88, 25],
      ],
    ],
    roads: [
      {
        line: [
          [62, 0],
          [62, 40],
        ],
        width: 6,
      },
      {
        line: [
          [72, 0],
          [72, 40],
        ],
        width: 1.8,
      },
    ],
  });
  expect(map.footBlocked(65.2, 22, 0.29)).toBe(true);
  expect(map.footBlocked(65.4, 22, 0.29)).toBe(false);
  expect(map.footBlocked(72, 22, 0.29)).toBe(false);
  expect(map.footBlocked(75, 22, 0.29)).toBe(true);
  expect(map.footBlocked(87.8, 22, 0.29)).toBe(true);
  expect(map.footBlocked(0, 0, 0.29)).toBe(true);
  expect(map.clearance(62, 22, 0.29)).toBe(-Infinity);
});
