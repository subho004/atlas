import { expect, it } from "vitest";
import { water } from "./roof-water";
import { streetMesh } from "./street-detail-mesh";

function render(seed: number, count: number, near: boolean) {
  const mesh = streetMesh([]);
  water(mesh, 12000, -24000, 13, 0.6, 0.8, seed, count, near);
  return mesh;
}

it("keeps tank banks grounded in their rotated footprints through detail changes", () => {
  let overflow = 0,
    maxHeight = 0,
    maxDrift = 0;
  for (let seed = -24; seed <= 24; seed++) {
    const count = 1 + (Math.abs(seed) % 4);
    let farHeight = 0;
    for (const near of [false, true]) {
      const { xyz, indices } = render(seed, count, near);
      expect(indices.length / 3).toBeLessThanOrEqual(
        count * (near ? 650 : 100),
      );
      let base = Infinity,
        peak = -Infinity;
      for (let i = 0; i < xyz.length; i += 3) {
        const x = xyz[i] - 12000,
          y = xyz[i + 1] + 24000;
        overflow = Math.max(
          overflow,
          Math.abs(0.6 * x + 0.8 * y) - 0.84 * count,
          Math.abs(0.6 * y - 0.8 * x) - 0.95,
        );
        base = Math.min(base, xyz[i + 2]);
        peak = Math.max(peak, xyz[i + 2]);
      }
      expect(base).toBeCloseTo(13);
      maxHeight = Math.max(maxHeight, peak - base);
      if (!near) farHeight = peak;
      else maxDrift = Math.max(maxDrift, Math.abs(peak - farHeight));
    }
  }
  expect(overflow).toBe(0);
  expect(maxHeight).toBeLessThan(3.6);
  expect(maxDrift).toBeLessThan(0.1);
});

it("varies tank finishes across buildings and keeps them stable on revisits", () => {
  const seen = new Set<string>();
  for (let seed = 0; seed < 80; seed++) {
    const { rgb } = render(seed, 1, false);
    const [r, , b] = rgb.slice(-4);
    if (r < 80 && b < 80) seen.add("black");
    if (b > r * 1.4) seen.add("blue");
    if (r > b * 1.8) seen.add("yellow");
    if (r > 140 && b > 120) seen.add("cream");
  }
  expect(seen.size).toBe(4);
  expect(render(282, 2, true).xyz).toEqual(render(282, 2, true).xyz);
  expect(render(282, 2, true).rgb).toEqual(render(282, 2, true).rgb);
});
