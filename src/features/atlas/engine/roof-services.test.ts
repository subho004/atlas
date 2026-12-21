import { it, expect } from "vitest";
import { services } from "./roof-services";
import { streetMesh } from "./street-detail-mesh";
const kinds = ["stairs", "lift", "vents", "hvac", "terrace"] as const;

it.each(kinds)(
  "grounds %s at both budgets without exceeding the reserved pad",
  (kind) => {
    let over = 0;
    for (let seed = -20; seed <= 20; seed++)
      for (const near of [false, true]) {
        const m = streetMesh([]);
        services(m, 5, 7, 11, 0.8, -0.6, seed, kind, near);
        let base = Infinity;
        for (let i = 0; i < m.xyz.length; i += 3) {
          const x = m.xyz[i] - 5,
            y = m.xyz[i + 1] - 7,
            h = m.xyz[i + 2] - 11;
          base = Math.min(base, h);
          over = Math.max(
            over,
            Math.abs(0.8 * x - 0.6 * y) - 1.9,
            Math.abs(0.6 * x + 0.8 * y) - 1.6,
            h - 3.62,
          );
        }
        expect(base).toBeCloseTo(0);
        expect(m.indices.length / 3).toBeLessThanOrEqual(
          near ? 500 : kind === "stairs" ? 55 : 132,
        );
      }
    expect(over).toBe(0);
  },
);
