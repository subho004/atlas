import type { Shop } from "../shopfronts";
import { destinationOn } from "./destinations";
import type { Edge } from "./network";

const cache = new WeakMap<readonly Shop[], WeakMap<Edge, number | null>>();
// Metres from the footway to a shopfront that still reads as standing by it.
const reach = 6;

function shopSide(edge: Edge, shops: readonly Shop[]) {
  let best: number | undefined,
    nearest = reach;
  for (let i = 1; i < edge.line.length; i++) {
    const [x, y] = edge.line[i - 1],
      dx = edge.line[i][0] - x,
      dy = edge.line[i][1] - y;
    const length = edge.ends[i] - edge.ends[i - 1];
    if (length < 0.01) continue;
    for (const [u, v] of shops) {
      const t = Math.max(
        0,
        Math.min(1, ((u - x) * dx + (v - y) * dy) / (dx * dx + dy * dy)),
      );
      const gap = Math.hypot(u - x - t * dx, v - y - t * dy);
      if (gap >= nearest) continue;
      nearest = gap;
      best = edge.ends[i - 1] + t * length;
    }
  }
  return best;
}

/** Distance along this footway of the best cover: a shopfront, a transit
 * stop, or failing both a block on a shopping or dining street. */
export function shelterOn(edge: Edge, shops: readonly Shop[]) {
  if (edge.kind !== 1 || edge.id < 0 || edge.length < 4) return;
  let known = cache.get(shops);
  if (!known) cache.set(shops, (known = new WeakMap()));
  let spot = known.get(edge);
  if (spot === undefined) {
    const site = destinationOn(edge);
    spot =
      shopSide(edge, shops) ??
      (site && site.purpose !== "photo" ? site.s : undefined) ??
      (edge.zone === 1 || edge.zone === 6 ? edge.length / 2 : null);
    if (spot !== null) spot = Math.max(1.2, Math.min(edge.length - 1.2, spot));
    known.set(edge, spot);
  }
  return spot ?? undefined;
}
