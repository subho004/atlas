import { it, expect } from "vitest";
import { siteInView } from "./worksites";
import { indexObstacles } from "./navigation/obstacles";
import { perimeter, yards } from "../construction";
it("reserves the truck apron without blocking the road", () => {
  const obstacles = indexObstacles({
    buildings: perimeter,
    trunks: [],
    water: [],
    roads: [],
    ground: Array.from({ length: 129 }, () => Array(129).fill(0)),
  });
  for (const { x, y } of yards) {
    expect(obstacles.footBlocked(x + 12, y - 2, 0.3)).toBe(true);
    expect(obstacles.footBlocked(x + 12, y - 4, 0.3)).toBe(false);
  }
});
it("requires a settled camera looking at the pad at the correct height", () => {
  const view = { height: 48, pitch: -37, walk: false, stable: true };
  const visible = (v: Partial<typeof view>) =>
    siteInView({ ...view, ...v }, 77, -32, 49, -Math.PI / 6);
  expect(visible({})).toBe(true);
  expect(visible({ pitch: 42 })).toBe(false);
  expect(visible({ stable: false })).toBe(false);
  expect(visible({ height: 3, pitch: 0 })).toBe(false);
  expect(visible({ height: 1.7, walk: true, pitch: 0 })).toBe(true);
});
