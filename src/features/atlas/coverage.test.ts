import { expect, it } from "vitest";
import {
  cellKey,
  inCoverage,
  inDistrict,
  clampEast,
  clampNorth,
} from "./coverage";
it("assigns signed cells once and retains district edge targets", () => {
  expect(cellKey(-0.1, -2048)).toBe("-1_-1");
  expect(cellKey(-2048.1, 2048)).toBe("-2_1");
  expect(inDistrict(2048, 2048)).toBe(true);
  expect(inDistrict(2049, 0)).toBe(false);
});
it("keeps camera clamps inside the rectangular processing envelope", () => {
  expect(inCoverage(-32768, -24576)).toBe(true);
  expect(inCoverage(32768, 0)).toBe(false);
  expect(inCoverage(0, 49152)).toBe(false);
  for (const x of [-1e6, 1e6])
    for (const y of [-1e6, 1e6])
      expect(inCoverage(clampEast(x), clampNorth(y))).toBe(true);
  expect(inCoverage(NaN, 0)).toBe(false);
});
