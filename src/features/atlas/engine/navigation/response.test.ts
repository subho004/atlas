import { createWalker } from "./walker";
import { describe, it, expect } from "vitest";
import { createResponse } from "./response";
import { createNavigation } from "./index";

describe("movement response", () => {
  it("integrates the same travel through acceleration and braking at 30 and 120Hz", () => {
    function path(hz: number) {
      const response = createResponse();
      let distance = 0;
      for (let i = 0; i < 2 * hz; i++)
        distance += response.advance(
          0,
          i < hz ? 1 : 0,
          2.2,
          1 / hz,
          11,
        ).forward;
      return distance;
    }
    expect(path(30)).toBeCloseTo(path(120), 4);
    expect(path(30)).toBeCloseTo(2.2, 3);
  });
  it("stays grounded descending a grade and climbs slower than it descends", async () => {
    const nav = createNavigation(document.createElement("canvas"), {
      roads: [
        {
          line: [
            [-10, 0],
            [10, 0],
          ],
        },
      ],
      buildings: [],
      trunks: [],
      water: [],
      ground: Array.from({ length: 129 }, (_, i) =>
        Array<number>(129).fill((i - 64) * 3.2),
      ),
    });
    try {
      await nav.mode(true);
      for (let i = 0; i < 14; i++) nav.update(0.1);
      nav.move(0, 1);
      for (let i = 0; i < 10; i++) nav.update(0.1);
      const up = nav.update(0.1);
      expect(up.speed).toBeLessThan(2.2);
      nav.move(0, -1);
      for (let i = 0; i < 10; i++) expect(nav.update(0.1).airborne).toBe(0);
      const down = nav.update(0.1);
      expect(down.speed).toBeGreaterThan(up.speed);
      expect(down.feetZ).toBeCloseTo(down.y * 0.1);
      nav.move(0, 0);
      const braking = nav.update(0.1);
      expect(braking.speed).toBeGreaterThan(0);
      expect(braking.speed).toBeLessThan(down.speed);
      for (let i = 0; i < 6; i++) nav.update(0.1);
      expect(nav.update(0.1).speed).toBe(0);
    } finally {
      nav.destroy();
    }
  });
});

it("does not reverse stride half way through a sideways step after backing up", () => {
  const walker = createWalker(
    () => 0,
    () => ({ level: -Infinity, depth: 0 }),
  );
  const pose = { x: 0, y: 0 };
  const move = (dx: number, dy: number) => {
    pose.x += dx;
    pose.y += dy;
  };
  for (let i = 0; i < 60; i++)
    walker.step(1 / 60, pose, 0, -1, false, 2.2, move);
  const start = walker.state(0).stride;
  for (let i = 0; i < 90; i++)
    walker.step(1 / 60, pose, 1, 0, false, 2.2, move);
  expect(walker.state(0).stride).toBeLessThan(start - 3);
  for (let i = 0; i < 120; i++)
    walker.step(1 / 60, pose, 0, 1, false, 2.2, move);
  expect(walker.state(0).stride).toBeGreaterThan(start);
});
