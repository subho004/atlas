import type { District } from "../data";

export const inspectValues = [
  "low",
  "mid",
  "tall",
  "tower",
  "prior",
  "levels",
  "source",
  "small",
  "large",
  "long",
  "simple",
  "complex",
  "recess",
  "green",
  "dense",
  "square",
] as const;
type Trait = (typeof inspectValues)[number];

// Calculated once per roof pick from the released footprint. Rotated plots
// use the longest edge as a local axis so north does not dictate proportions.
export function survey(
  building: District["buildings"][number],
  trees: number[][],
): Trait[] {
  const { ring, height, flag } = building;
  const traits: Trait[] = [height <= 9 ? "low" : height < 18 ? "mid" : "tall"];
  if (height >= 30) traits.push("tower");
  if (flag === "prior" || flag === "levels" || flag === "source")
    traits.push(flag);
  let area = 0,
    longest = 0,
    c = 1,
    s = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x, y] = ring[i],
      [a, b] = ring[(i + 1) % ring.length];
    area += x * b - y * a;
    const d = Math.hypot(a - x, b - y);
    if (d > longest) {
      longest = d;
      c = (a - x) / d;
      s = (b - y) / d;
    }
  }
  area = Math.abs(area) / 2;
  if (area < 90) traits.push("small");
  if (area >= 600) traits.push("large");
  const u = ring.map(([x, y]) => x * c + y * s),
    v = ring.map(([x, y]) => y * c - x * s);
  const span = (a: number[]) => Math.max(...a) - Math.min(...a);
  const a = span(u),
    b = span(v);
  if (Math.max(a, b) > 2.3 * Math.min(a, b)) traits.push("long");
  if (ring.length === 4) traits.push("simple");
  if (ring.length >= 8) traits.push("complex");
  if (area < 0.75 * a * b) traits.push("recess");
  if (area > 0.92 * a * b && Math.max(a, b) <= 1.18 * Math.min(a, b))
    traits.push("square");
  const x = ring.reduce((sum, p) => sum + p[0], 0) / ring.length,
    y = ring.reduce((sum, p) => sum + p[1], 0) / ring.length;
  let count = 0;
  for (const [tx, ty] of trees) {
    if ((tx - x) ** 2 + (ty - y) ** 2 > 30 ** 2) continue;
    count++;
    if (count === 3) traits.push("green");
    if (count === 8) {
      traits.push("dense");
      break;
    }
  }
  return traits;
}
