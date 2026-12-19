import { it, expect } from "vitest";
import { createLift, levels } from "./lift";
it("accelerates under gravity, brakes to hover and respects roofs", () => {
  const lift = createLift();
  lift.drop();
  let z = lift.step(100, 0.1, 0, 1, 20);
  expect(z).toBeCloseTo(100 - 0.04905);
  lift.drop();
  for (let i = 0; i < 45; i++) z = lift.step(z, 0.1, 0, 1, 20);
  expect(lift.velocity).toBe(0);
  expect(z).toBeGreaterThan(99);
  lift.drop();
  for (let i = 0; i < 60; i++) z = lift.step(z, 0.1, 0, 1, 20);
  expect(z).toBe(20);
  expect(lift.falling).toBe(false);
});
it("flies to each level and accepts manual override", () => {
  const lift = createLift();
  let z = 245;
  for (const target of levels) {
    lift.level(target);
    for (let i = 0; i < 240; i++) z = lift.step(z, 0.05, 0, 1, 4);
    expect(z).toBe(target);
  }
  lift.level(15);
  expect(lift.step(z, 0.1, 1, 1, 4)).toBeGreaterThan(z);
});
