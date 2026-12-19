import { expect, it } from "vitest";
import { openingMotion, shopFraction, shopsOpen } from "./shop-hours";
import { schedule } from "./living/schedule";

it("admits customers only when the bottom rail has cleared the entrance", () => {
  for (let minute = 0; minute < 1440; minute++) {
    const hour = minute / 60;
    const plan = schedule({
      ms: (minute - 330) * 60000,
      profile: "Weekday",
      rain: false,
      density: 100,
    });
    expect(plan.shops).toBe(shopsOpen(hour));
    if (plan.shops) expect(shopFraction(hour)).toBe(1);
  }
  expect(shopFraction(8 + 28 / 60)).toBeCloseTo(0.5);
  expect(shopFraction(21 + 32 / 60)).toBeCloseTo(0.5);
  expect(shopFraction(22)).toBe(0);
});
it("starts in the correct pose, slews across clock jumps and can reverse", () => {
  const run = openingMotion();
  expect(run(5, 0)).toBe(0);
  let prior = 0;
  for (let i = 0; i < 12; i++) {
    const pose = run(10, 0.1);
    expect(pose).toBeGreaterThan(prior);
    expect(pose - prior).toBeLessThan(0.06);
    prior = pose;
  }
  expect(run(22, 0.05)).toBeLessThan(prior);
  for (let j = 0; j < 70; j++) run(22, 0.1);
  expect(run(22, 0)).toBe(0);
  expect(openingMotion()(12, 0)).toBe(1);
});
