import type { District, Point } from "./obstacles";

export function nearest(
  x: number,
  y: number,
  [ax, ay]: number[],
  [bx, by]: number[],
  out: Point = { x: 0, y: 0 },
) {
  const dx = bx - ax,
    dy = by - ay;
  const t = Math.max(
    0,
    Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)),
  );
  out.x = ax + t * dx;
  out.y = ay + t * dy;
  return out;
}

type Segment = { a: number[]; b: number[]; radius: number };
const district = (x: number, y: number) =>
  Math.max(Math.abs(x), Math.abs(y)) < 2046;

// Run only on a teleport or descent. Keep short footpaths centred. A street
// destination should put the player beside traffic, including on cross streets.
export function landing(
  x: number,
  y: number,
  roads: District["roads"],
  blocked: (x: number, y: number) => boolean,
  search = 12,
  inside = district,
) {
  const p = { x: 0, y: 0 };
  let anchor: Point | undefined,
    min = Infinity;
  for (const { line } of roads) {
    for (let i = 1; i < line.length; i++) {
      nearest(x, y, line[i - 1], line[i], p);
      const d = (x - p.x) ** 2 + (y - p.y) ** 2;
      if (d >= min || !inside(p.x, p.y)) continue;
      min = d;
      anchor = { ...p };
    }
  }
  if (!anchor) throw new Error("No clear road found");

  const local: Segment[] = [];
  for (const { line, width = 0 } of roads) {
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1],
        b = line[i];
      nearest(anchor.x, anchor.y, a, b, p);
      if ((p.x - anchor.x) ** 2 + (p.y - anchor.y) ** 2 < (search + 16) ** 2)
        local.push({ a, b, radius: width >= 3 ? width / 2 + 0.32 : 0 });
    }
  }
  function clear(px: number, py: number) {
    if (!inside(px, py) || blocked(px, py)) return false;
    for (const { a, b, radius } of local) {
      if (!radius) continue;
      nearest(px, py, a, b, p);
      if ((px - p.x) ** 2 + (py - p.y) ** 2 < radius ** 2) return false;
    }
    return true;
  }
  if (clear(anchor.x, anchor.y)) return anchor;
  // Keep a deliberately chosen sidewalk camera if its entire footprint fits.
  if (min <= 7.5 ** 2 && clear(x, y)) return { x, y };
  let best: Point | undefined,
    closest = Infinity;
  function consider(px: number, py: number) {
    const d = (x - px) ** 2 + (y - py) ** 2;
    if (d >= closest || !clear(px, py)) return;
    closest = d;
    best = { x: px, y: py };
  }
  const offsets = [0];
  for (let d = 1.5; d <= search; d += 1.5) offsets.push(d, -d);
  for (const { a, b, radius } of local) {
    const dx = b[0] - a[0],
      dy = b[1] - a[1];
    const length = Math.hypot(dx, dy);
    if (length < 0.001) continue;
    const u = dx / length,
      v = dy / length;
    const t = (x - a[0]) * u + (y - a[1]) * v;
    for (const along of offsets) {
      const s = Math.max(0, Math.min(length, t + along));
      const px = a[0] + s * u,
        py = a[1] + s * v;
      if ((px - anchor.x) ** 2 + (py - anchor.y) ** 2 > search ** 2) continue;
      if (!radius) consider(px, py);
      else
        for (const r of [
          radius + 0.16,
          -radius - 0.16,
          radius + 0.9,
          -radius - 0.9,
        ])
          consider(px - v * r, py + u * r);
    }
  }
  if (!best && search < 48)
    return landing(x, y, roads, blocked, search * 2, inside);
  if (!best) throw new Error("No clear verge found");
  return best;
}

// A search pin can sit inside a building. Look along an open sightline
// from the verge when the incoming flight direction faces a wall.
export function streetHeading(
  p: Point,
  heading: number,
  blocked: (x: number, y: number) => boolean,
) {
  let best = heading,
    longest = 0;
  for (const turn of [
    0, 30, -30, 60, -60, 90, -90, 120, -120, 150, -150, 180,
  ]) {
    const angle = ((heading + turn) * Math.PI) / 180;
    let d = 0.5;
    while (
      d <= 10 &&
      !blocked(p.x + Math.sin(angle) * d, p.y + Math.cos(angle) * d)
    )
      d += 0.5;
    if (d > longest) {
      best = heading + turn;
      longest = d;
    }
    if (longest > 10) break;
  }
  return (best + 360) % 360;
}
