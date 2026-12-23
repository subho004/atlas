import { expect, it } from "vitest";
import { pacer } from "./pacer";

function rendered(refresh: number, rate: number) {
  const ready = pacer();
  let frames = 0;
  for (let i = 1; i <= refresh * 10; i++)
    if (ready((i * 1000) / refresh, rate)) frames++;
  return frames / 10;
}

it.each([60, 75, 90, 120, 144, 165, 240])(
  "holds a 60 FPS cap on a %i Hz display",
  (refresh) => {
    expect(rendered(refresh, 60)).toBeGreaterThanOrEqual(59.5);
    expect(rendered(refresh, 60)).toBeLessThanOrEqual(60.5);
  },
);

it("holds the Eco cap and never exceeds a slow display", () => {
  expect(rendered(144, 30)).toBeCloseTo(30, 0);
  expect(rendered(50, 60)).toBe(50);
});

it("does not burst after a stall", () => {
  const ready = pacer();
  ready(16, 60);
  expect(ready(5000, 60)).toBe(true);
  expect(ready(5007, 60)).toBe(false);
});
