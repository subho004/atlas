import { z } from "zod";
import { grid, distance } from "./network";
import { random } from "./schedule";
import type { Frame, Point } from "./types";

export type Support = Point & { z: number };
export type Habitat = {
  id: number;
  crow: boolean;
  feed: Support;
  roost: Support;
  slope: number;
  scale: number;
};
type Atlas = Map<number, Habitat[]>;
const coordinate = z.number().min(-2048).max(2048);
const records = z
  .array(
    z.tuple([
      z.int().min(0).max(100000),
      coordinate,
      coordinate,
      z.number().min(0).max(0.08),
      coordinate,
      coordinate,
      z.number().min(0.8).max(1.3),
    ]),
  )
  .max(4000);

// Keep only a spatial index of short, statically cleared flight corridors.
// Elevation always comes from the same two ground triangles as navigation.
export function habitats(
  raw: unknown,
  floor: (x: number, y: number) => number,
): Atlas {
  const cells: Atlas = new Map();
  for (const [id, x, y, z, a, b, h] of records.parse(raw)) {
    const feed = { x, y, z: floor(x, y) + z };
    const roost = { x: a, y: b, z: floor(a, b) + h };
    const d = distance(feed, roost);
    if (d < 3 || d > 7) throw Error("Unsupported bird corridor");
    const key = grid(x, y);
    const sites = cells.get(key) ?? [];
    const slope =
      floor(x + (0.36 * (x - a)) / d, y + (0.36 * (y - b)) / d) - floor(x, y);
    sites.push({
      id,
      crow: random(id) < 0.32,
      feed,
      roost,
      slope: slope / 0.36,
      scale: 0.95 + 0.1 * random(id + 124),
    });
    cells.set(key, sites);
  }
  return cells;
}

type Eye = Pick<Frame, "x" | "y" | "height" | "density" | "compact" | "eco">;
// The seat and the top rail belong to the same fixture. Check the
// seated footprint before creating a roost, including in the rain.
export function availablePerch(
  site: Habitat,
  actors: readonly (Point & { seated?: boolean })[],
) {
  return !actors.some((a) => a.seated && distance(a, site.roost) < 1.24);
}

export function shortlist(cells: Atlas, eye: Eye, day: number) {
  const radius = eye.eco ? 23 : eye.compact ? 32 : 45;
  if (eye.height > radius || !eye.density || day <= 0.07) return [];
  const count = eye.eco ? 2 : eye.compact ? 3 : 6;
  const sites: Habitat[] = [];
  for (let i = -1; i <= 1; i++)
    for (let j = -1; j <= 1; j++) {
      const bucket = cells.get(grid(eye.x + 64 * i, eye.y + 64 * j));
      if (!bucket) continue;
      for (const q of bucket) {
        if (
          random(q.id + 159) > Math.min(eye.density / 100, (day - 0.07) * 2.2)
        )
          continue;
        if (Math.hypot(distance(q.feed, eye), eye.height) < radius)
          sites.push(q);
      }
    }
  sites.sort((a, b) => distance(a.feed, eye) - distance(b.feed, eye));
  return sites.slice(0, count);
}
