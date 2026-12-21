import { expect, it } from "vitest";
import { yards, shift, patrol, liftCycle, delivery } from "./construction";

it("advances the two pilot sites independently on civil dates", () => {
  const at = (date: string) =>
    yards.map((site) => shift(site, Date.parse(date + "+05:30")));
  expect(at("2026-12-18T10:00")).toEqual([
    { phase: 1, working: true, preview: false },
    { phase: 0, working: true, preview: false },
  ]);
  for (const when of [
    "2026-12-18T13:30",
    "2026-12-20T09:00",
    "2026-12-21T18:00",
    "2027-10-01T10:00",
  ])
    expect(at(when).every((s) => !s.working)).toBe(true);
  expect(at("2027-03-21T10:00").map((s) => s.phase)).toEqual([2, 1]);
});
it("lifts clear before slewing and lowers to each deck", () => {
  for (let t = 0; t < 96; t += 0.25) {
    const p = liftCycle(t, 1);
    if (p.angle < 0 && p.angle > Math.atan2(-8.5, -4))
      expect(p.z).toBeCloseTo(18);
    expect(delivery(t)).toBeGreaterThanOrEqual(0.9);
    expect(delivery(t)).toBeLessThan(20);
    for (let i = 0; i < 3; i++) expect(patrol(t, i).speed).toBeLessThan(1.8);
  }
  expect(liftCycle(53, 1).z).toBeCloseTo(9.8);
  expect(liftCycle(96, 0)).toEqual(liftCycle(0, 0));
});
