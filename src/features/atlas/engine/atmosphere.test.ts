import { expect, it } from "vitest";
import { daylightProfile } from "./atmosphere";
it("fades direct warmth in cloud or darkness and leaves noon neutral", () => {
  expect(daylightProfile(2, "Clear").gold).toBe(1);
  expect(daylightProfile(2, "Rain").gold).toBeLessThan(0.2);
  expect(daylightProfile(-20, "Clear").day).toBe(0);
  expect(daylightProfile(65, "Clear").gold).toBe(0);
  expect(daylightProfile(-1, "Clear").day).toBeCloseTo(0.5);
});
