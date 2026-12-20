import {
  railService,
  yellowOffset,
  dwellSeconds,
  type Direction,
} from "./rail-service";
import type { Point, Profile } from "./types";
type Pair = [number, number];
export function yellowTrack(points: Pair[], stations: Point[]) {
  const distance = [0];
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i],
      [a, b] = points[i - 1];
    distance.push(distance[i - 1] + Math.hypot(x - a, y - b));
  }
  const direction: Direction = points[0][0] < points.at(-1)![0] ? 0 : 1;
  const stops = stations
    .map(({ x, y }) => {
      let min = Infinity,
        at = 0;
      for (let i = 1; i < points.length; i++) {
        const [a, b] = points[i - 1],
          dx = points[i][0] - a,
          dy = points[i][1] - b;
        const t = Math.max(
          0,
          Math.min(1, ((x - a) * dx + (y - b) * dy) / (dx * dx + dy * dy || 1)),
        );
        const gap = Math.hypot(x - a - t * dx, y - b - t * dy);
        if (gap < min) {
          min = gap;
          at = distance[i - 1] + t * (distance[i] - distance[i - 1]);
        }
      }
      return at;
    })
    .sort((a, b) => a - b);
  const calls = stops.map((_, i) => yellowOffset(direction, i));
  function positions(ms: number, profile: Profile) {
    const service = railService(ms, profile);
    if (!service) return [];
    const now = (ms - service.origin) / 1000;
    const trains = [];
    for (const departure of service.trips[direction]) {
      const age = now - departure;
      if (age < 0) break;
      const i = calls.findIndex((t) => age <= t);
      if (i < 0) continue;
      const prev = Math.max(0, i - 1);
      const u = i
        ? Math.min(
            1,
            (age - calls[prev]) / (calls[i] - calls[prev] - dwellSeconds),
          )
        : 0;
      const s = stops[prev] + (stops[i] - stops[prev]) * u * u * (3 - 2 * u);
      const j = Math.max(
        1,
        distance.findIndex((d) => d >= s),
      );
      const t = (s - distance[j - 1]) / (distance[j] - distance[j - 1] || 1);
      const [x, y] = points[j - 1];
      trains.push({
        departure,
        x: x + (points[j][0] - x) * t,
        y: y + (points[j][1] - y) * t,
      });
    }
    return trains;
  }
  return { direction, positions, stops };
}
