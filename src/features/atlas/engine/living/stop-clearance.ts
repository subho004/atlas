import { grid } from "./network";
import type { Point } from "./types";
import paint from "./painted-crossings.json";

export type StopCheck = (x: number, y: number, yaw: number) => boolean;
type Envelope = { length: number; width: number };
type Crossing = Point & { u: number; v: number; half: number };
let cells: Map<number, Crossing[]> | undefined;

// pipeline/painted_crossings.py includes every painted approach, even where
// the pedestrian graph has no clear path between verges.
function indexPaint() {
  const bins = new Map<number, Crossing[]>();
  for (const [cx, cy, dx, dy, width] of paint) {
    const zone = {
      x: cx / 100,
      y: cy / 100,
      u: dx / 10000,
      v: dy / 10000,
      half: width / 20,
    };
    // A 12 m crossing plus the passenger vehicle radius and stopping buffer
    // touch only buckets within 16 m. Index once on first use.
    for (
      let i = Math.floor((zone.x - 16) / 64);
      i <= Math.floor((zone.x + 16) / 64);
      i++
    ) {
      for (
        let j = Math.floor((zone.y - 16) / 64);
        j <= Math.floor((zone.y + 16) / 64);
        j++
      ) {
        const id = grid(i * 64, j * 64);
        const entries = bins.get(id);
        if (entries) entries.push(zone);
        else bins.set(id, [zone]);
      }
    }
  }
  return bins;
}

export function clearOfPaint(x: number, y: number, radius: number) {
  if (Math.max(Math.abs(x), Math.abs(y)) > 2064) return true;
  const zones = (cells ??= indexPaint()).get(grid(x, y));
  if (!zones) return true;
  for (const z of zones) {
    const dx = x - z.x,
      dy = y - z.y;
    const along = dx * z.u + dy * z.v;
    const across = dy * z.u - dx * z.v;
    // road_details.crossing centres a 2.55 m stripe and puts the last
    // approach studs at +2.685 m. Reserve the whole width through the bar.
    const a = Math.max(0, -1.28 - along, along - 2.69);
    const b = Math.max(0, Math.abs(across) - z.half);
    if (a * a + b * b <= (radius + 0.05) ** 2) return false;
  }
  return true;
}

// A circumscribed footprint tolerates a heading change on the final bend.
// Reserve lateral room for the city driver's last opposing-traffic manoeuvre.
export const passingRoom = 1.42;
export function stopRadius(car: Envelope) {
  return Math.hypot(car.length, car.width) / 2 + 0.2;
}

// A crossing belongs to just one Walk chunk despite the padded index.
export function paintedIn(x: number, y: number, width: number) {
  const nearby = (cells ??= indexPaint()).get(grid(x, y));
  return (
    nearby?.filter(
      (p) => p.x >= x && p.x < x + width && p.y >= y && p.y < y + width,
    ) ?? []
  );
}
