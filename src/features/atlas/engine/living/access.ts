import { angle, at, distance, type Edge, type Network } from "./network";
import type { Point } from "./types";

// Recompute only on an anchor change. A long approach is not usable by a
// coach when every exit inside the visible neighbourhood narrows or bends.
// Reverse reachability handles chains of short links and one-way loops.
export function localAccess(graph: Network) {
  const widths = [4, 5.6, 7, 8];
  const blocked = widths.map(() => new Set<number>());
  function focus(point: Point) {
    const local: Edge[] = [];
    for (const id of graph.nearby(point, 100)) {
      const e = graph.edges[id];
      if (e.kind === 0 && distance(at(e, e.length), point) < 96) local.push(e);
    }
    widths.forEach((width, slot) => {
      const pending = blocked[slot];
      pending.clear();
      for (const e of local) if (e.width >= width) pending.add(e.id);
      const previous = new Map<number, number[]>(),
        exits: number[] = [];
      for (const id of pending) {
        const e = graph.edges[id],
          yaw = at(e, e.length).yaw;
        for (const next of e.next) {
          const road = graph.edges[next];
          if (
            road.width < width ||
            Math.abs(angle(at(road, 0).yaw - yaw)) > (width === 8 ? 0.67 : 2.65)
          )
            continue;
          if (!pending.has(next)) {
            exits.push(id);
            break;
          }
          const from = previous.get(next) ?? [];
          from.push(id);
          previous.set(next, from);
        }
      }
      for (let i = 0; i < exits.length; i++) {
        const id = exits[i];
        if (!pending.delete(id)) continue;
        const from = previous.get(id);
        if (from) exits.push(...from);
      }
    });
  }
  function remaining(width: number, id: number) {
    const slot = width >= 8 ? 3 : width >= 7 ? 2 : width >= 5.6 ? 1 : 0;
    return blocked[slot].has(id) ? 0 : graph.remaining(width, id);
  }
  return { ...graph, remaining, focus };
}
