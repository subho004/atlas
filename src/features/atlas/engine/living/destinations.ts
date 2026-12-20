import { grid, type Edge } from "./network";
import anchors from "./pedestrian-sites.json";
import type { Plan } from "./schedule";

const purposes = ["bus", "metro", "rail", "photo"] as const;
type Site = { x: number; y: number; purpose: (typeof purposes)[number] };
const bins = new Map<number, Site[]>();
for (const [kind, x, y] of anchors) {
  const key = grid(x, y);
  const sites = bins.get(key) ?? [];
  sites.push({ x, y, purpose: purposes[kind] });
  bins.set(key, sites);
}
export type Stop = Site & { s: number; gap: number };
const cache = new WeakMap<Edge, Stop | null>();

// Project onto an actual footpath and leave both ends clear. Keep a
// negative cache too, so ordinary residential blocks are cheap to revisit.
export function destinationOn(edge: Edge) {
  if (edge.kind !== 1 || edge.id < 0 || edge.length < 5 || edge.width < 1.1)
    return;
  const known = cache.get(edge);
  if (known !== undefined) return known ?? undefined;
  let best: Stop | undefined;
  for (let i = 1; i < edge.line.length; i++) {
    const [x, y] = edge.line[i - 1],
      [u, v] = edge.line[i];
    const length = edge.ends[i] - edge.ends[i - 1];
    if (length < 0.01) continue;
    const cells = Math.ceil(length / 48);
    for (let step = 0; step <= cells; step++) {
      const key = grid(
        x + ((u - x) * step) / cells,
        y + ((v - y) * step) / cells,
      );
      for (let dx = -1; dx <= 1; dx++)
        for (let dy = -1; dy <= 1; dy++) {
          const sites = bins.get(key + dx * 16384 + dy);
          if (!sites) continue;
          for (const site of sites) {
            const along =
              ((site.x - x) * (u - x) + (site.y - y) * (v - y)) / length;
            const t = Math.max(0, Math.min(length, along));
            const gap = Math.hypot(
              site.x - x - ((u - x) * t) / length,
              site.y - y - ((v - y) * t) / length,
            );
            const reach =
              site.purpose === "bus" ? 5 : site.purpose === "metro" ? 14 : 42;
            if (gap > reach || gap >= (best?.gap ?? Infinity)) continue;
            const s = Math.max(
              1.8,
              Math.min(edge.length - 1.8, edge.ends[i - 1] + t),
            );
            best = { ...site, s, gap };
          }
        }
    }
  }
  cache.set(edge, best ?? null);
  return best;
}
export function visitingTime(p: Plan, purpose: Site["purpose"]) {
  return purpose === "photo"
    ? !p.rain && p.hour >= 6 && p.hour < 19
    : purpose === "rail" || (p.hour >= 5.5 && p.hour < 23);
}
