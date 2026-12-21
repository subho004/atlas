import { cellSize, inCoverage, inDistrict } from "../../coverage";
import type { loadWalkCell } from "./regional-walk";
import { indexObstacles, type Point } from "./obstacles";

type Index = ReturnType<typeof indexObstacles>;
type Entry = { controller: AbortController; index?: Index; retry?: number };
function key(x: number, y: number) {
  return Math.floor(x / cellSize) * 1024 + Math.floor(y / cellSize);
}

// Keep the cells touching a 168 m square around the walker. Both sides of a
// seam participate in the same Rapier sweep before the capsule can cross.
export function walkWindow(
  home: Index,
  ground: number[][],
  load: typeof loadWalkCell,
  invalidate: () => void,
) {
  const active = new Map<number, Entry>();
  let lastX = Infinity,
    lastY = Infinity;
  function clear() {
    for (const entry of active.values()) entry.controller.abort();
    active.clear();
    lastX = lastY = Infinity;
    invalidate();
  }
  function enter(
    point: Point,
    index: Index,
    controller = new AbortController(),
  ) {
    clear();
    if (index !== home)
      active.set(key(point.x, point.y), {
        controller,
        index,
      });
    stream(point.x, point.y);
  }

  function stream(x: number, y: number) {
    if (Math.max(Math.abs(lastX - x), Math.abs(lastY - y)) < 3) return;
    lastX = x;
    lastY = y;
    const needed = new Set<number>();
    for (const a of [x - 84, x + 84])
      for (const b of [y - 84, y + 84]) {
        if (!inCoverage(a, b) || inDistrict(a, b)) continue;
        const id = key(a, b);
        if (needed.has(id)) continue;
        needed.add(id);
        const current = active.get(id);
        if (current && (!current.retry || performance.now() < current.retry))
          continue;
        const entry: Entry = { controller: new AbortController() };
        active.set(id, entry);
        const signal = entry.controller.signal;
        void load(a, b, ground, signal)
          .then((data) => {
            if (signal.aborted) return;
            entry.index = indexObstacles(data);
            invalidate();
          })
          .catch((error: unknown) => {
            if (signal.aborted) return;
            entry.retry = performance.now() + 5000;
            console.warn("Could not load neighbouring street", error);
          });
      }
    for (const [id, entry] of active)
      if (!needed.has(id)) {
        entry.controller.abort();
        active.delete(id);
        if (entry.index) invalidate();
      }
  }
  function get(x: number, y: number) {
    return inDistrict(x, y) ? home : active.get(key(x, y))?.index;
  }
  function destination(x: number, y: number) {
    // Account for the capsule radius even at a four-cell corner.
    for (const a of [x - 0.4, x + 0.4])
      for (const b of [y - 0.4, y + 0.4]) {
        if (!inCoverage(a, b) || !get(a, b)) {
          lastX = Infinity;
          return;
        }
      }
    return get(x, y);
  }
  function nearby(x: number, y: number) {
    const walls = home.nearby(x, y);
    for (const { index } of active.values())
      if (index) for (const wall of index.nearby(x, y)) walls.add(wall);
    return walls;
  }
  return { enter, stream, destination, nearby, clear };
}
