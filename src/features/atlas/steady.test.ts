import { expect, it } from "vitest";
import { steady } from "./steady";

it("keeps the previous value only while nothing differs", () => {
  const act = () => {};
  const ride = { riding: false, act, stops: [{ x: 1 }], name: undefined };
  expect(steady(ride, { ...ride, stops: [{ x: 1 }] })).toBe(ride);
  for (const change of [
    { riding: true },
    { act: () => {} },
    { stops: [{ x: 2 }] },
    { stops: [] },
  ]) {
    const next = { ...ride, ...change };
    expect(steady(ride, next)).toBe(next);
  }
  expect(steady(undefined, ride)).toBe(ride);
});
