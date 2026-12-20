import { expect, it } from "vitest";
import { solar } from "./roof-solar";
import { streetMesh } from "./street-detail-mesh";

function rack(seed: number, count: number, heater: boolean, near: boolean) {
  const m = streetMesh([]);
  solar(m, 32, -6, 14, seed, count, heater, near);
  return m;
}

it("keeps both solar systems supported, inside the reserved pad and within the geometry budget", () => {
  for (const heater of [true, false])
    for (const count of heater ? [2] : [1, 2, 3, 4, 5, 6])
      for (const near of [true, false])
        for (const seed of [-100, 5, 121, 49]) {
          const { xyz, indices } = rack(seed, count, heater, near);
          expect(indices.length / 3).toBeLessThanOrEqual(
            heater ? (near ? 500 : 119) : count * (near ? 150 : 39),
          );
          const z = xyz.filter((_, i) => i % 3 === 2);
          expect(Math.min(...z)).toBe(14);
          expect(Math.max(...z)).toBeLessThan(16.5);
          expect(
            xyz.every((value, i) =>
              i % 3 === 0
                ? Math.abs(value - 32) <= count * 0.575
                : i % 3 === 1
                  ? Math.abs(value + 6) <= 1.4
                  : Number.isFinite(value),
            ),
          ).toBe(true);
          expect(xyz[8]).toBeGreaterThan(xyz[2]);
        }
});
it("preserves the silhouette and deterministic palette across repeated builds", () => {
  for (const heater of [true, false]) {
    const near = rack(2, 2, heater, true),
      far = rack(2, 2, heater, false);
    expect(near.rgb).toEqual(rack(2, 2, heater, true).rgb);
    expect(near.xyz.slice(0, 12)).toEqual(far.xyz.slice(0, 12));
    expect(near.indices.length).toBeGreaterThan(far.indices.length);
  }
});
