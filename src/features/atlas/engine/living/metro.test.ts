import { it, expect } from "vitest";
import { railPath, service } from "./metro";

const path = railPath(
  [
    [0, 0, 0],
    [0, 900, 4],
    [0, 2100, 6],
    [0, 2800, 0],
  ],
  [
    [1, 2100, 6, 0],
    [-1, 900, 4, 0],
  ],
);
it("orders platforms in travel direction, interpolates the grade and dwells at each platform", () => {
  expect(path.stops).toEqual([900, 2100]);
  expect(path.position(1500)).toEqual({ x: 0, y: 1500, z: 5 });
  for (const [i, s] of path.stops.entries()) {
    const arrival = s / 16 + 8 + i * 40;
    expect(path.chainage(arrival - 1)).toBeLessThan(s);
    expect(path.chainage(arrival + 12)).toBe(s);
    expect(path.chainage(arrival + 24)).toBe(s);
    expect(path.chainage(arrival + 25)).toBeGreaterThan(s);
  }
});
it("resets outside the map and respects the operating speed through both stations", () => {
  expect(path.chainage(51)).toBe(path.chainage(771));
  for (let i = 1; i < 260; i++) {
    const travel = path.chainage(i) - path.chainage(i - 1);
    expect(travel).toBeGreaterThanOrEqual(0);
    expect(travel).toBeLessThanOrEqual(16);
  }
});
it("uses IST with a later Sunday start and no late night service", () => {
  const ist = (day: number, hour: number) =>
    Date.UTC(2025, 11, day, hour) - 19800000;
  expect(service(ist(21, 6))).toBe(false);
  expect(service(ist(21, 7))).toBe(true);
  expect(service(ist(22, 6))).toBe(true);
  expect(service(ist(22, 23))).toBe(false);
});
