import { describe, expect, it } from "vitest";
import { lawn, palette } from "./understory";

describe("park ground cover", () => {
  const plants = lawn({
    parks: [
      [
        [-8, -8],
        [8, -8],
        [8, 8],
        [-8, 8],
      ],
    ],
    roads: [
      {
        name: "Path",
        width: 2,
        line: [
          [-10, 0],
          [10, 0],
        ],
      },
    ],
    water: [
      [
        [1, 1],
        [7, 1],
        [7, 7],
        [1, 7],
      ],
    ],
  });
  it("keeps ground cover inside parks and away from paths and ponds", () => {
    const visible = plants(0, 0);
    expect(visible.length).toBeGreaterThan(60);
    for (const { x, y, height } of visible) {
      expect(Math.max(Math.abs(x), Math.abs(y))).toBeLessThan(8);
      expect(Math.abs(y)).toBeGreaterThan(1.4);
      expect(x > 1 && x < 7 && y > 1 && y < 7).toBe(false);
      expect(height).toBeGreaterThan(0);
    }
    expect(plants(60, 60)).toEqual([]);
  });
  it("retains clump locations when walking across a cell", () => {
    expect(plants(1, 0)).toEqual(plants(0, 0));
  });
  it("greens in monsoon and warms in summer", () => {
    expect(palette("Summer")[0]).toBeGreaterThan(palette("Monsoon")[0]);
    expect(palette("Summer")[1]).toBeLessThan(palette("Monsoon")[1]);
  });
});

it("reserves paved shoulders around four-metre streets", () => {
  const plot = lawn({
    parks: [
      [
        [-9, -9],
        [9, -9],
        [9, 9],
        [-9, 9],
      ],
    ],
    roads: [
      {
        name: "Lane",
        width: 4,
        line: [
          [-10, 0],
          [10, 0],
        ],
      },
    ],
    water: [],
  });
  const grass = plot(0, 0);
  expect(grass.length).toBeGreaterThan(80);
  expect(grass.every(({ y }) => Math.abs(y) >= 2.93)).toBe(true);
});
