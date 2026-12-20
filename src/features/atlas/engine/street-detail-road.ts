import type { Mesh } from "./street-detail-mesh";
import {
  along,
  occupied,
  roadAt,
  seed,
  size,
  type Axis,
  type Lamp,
  type Site,
} from "./street-detail-sites";

export function planting(m: Mesh, x: number, y: number, height: number) {
  let state = seed(x, y);
  const rand = () =>
    (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296;
  for (let i = 0; i < 28; i++) {
    const a = rand() * Math.PI * 2,
      dx = Math.cos(a),
      dy = Math.sin(a),
      r = rand() * 0.39;
    const u = x + r * dx,
      v = y + r * dy,
      z = m.z(u, v) + 0.04;
    const h = height * (0.48 + 0.56 * rand()) * (1 - r);
    const w = h * 0.14;
    m.face(
      [0x63703a, 0x717c39, 0x475d2d, 0x788743][i % 4],
      [u - w * dy, v + w * dx, z],
      [u + w * dy, v - w * dx, z],
      [
        u + dx * h * 0.51 + w * dy * 0.25,
        v + dy * h * 0.51 - w * dx * 0.25,
        z + h,
      ],
      [
        u + dx * h * 0.51 - w * dy * 0.25,
        v + dy * h * 0.51 + dx * w * 0.25,
        z + h,
      ],
    );
  }
}
function pavement(
  m: Mesh,
  site: Site,
  axis: Axis,
  t: number,
  step: number,
  side: number,
  eco: boolean,
) {
  const { dx, dy, r } = axis;
  const [x, y] = along(axis, t, side * (r + 0.1));
  if (roadAt(site.axes, x, y, axis, step * 0.4) || occupied(site, x, y)) return;
  const k = seed(x, y);
  const width = r >= 3.5 ? 1.55 : 1;
  const [u, v] = along(axis, t, side * (r + 0.19 + 0.5 * width));
  if (occupied(site, u, v) || roadAt(site.axes, u, v, axis, step * 0.5)) return;
  for (const end of [t - step * 0.5, t + step * 0.5]) {
    const [a, b] = along(axis, end, side * (r + 0.19 + width));
    const [c, d] = along(axis, end, side * r);
    if (roadAt(site.axes, a, b, axis) || roadAt(site.axes, c, d, axis)) return;
  }
  const kerb =
    r >= 3.5
      ? Math.floor(t / 2) % 2
        ? 0xc1bca9
        : 0x46443e
      : k % 4 === 0
        ? 0x98907d
        : 0xafa490;
  m.box(x, y, dx, dy, step - 0.012, 0.196, 0.185, 0.23, kerb, true);
  const tile = [0x988b79, 0x9b8f7a, 0x978773, 0x928571, 0x988a76][k % 5];
  m.box(u, v, dx, dy, step - 0.02, width - 0.015, 0.167, 0.19, tile, true);
  if (eco) return;
  if (k % 14 === 0) {
    m.box(u, v, dx, dy, 0.56, 0.46, 0.182, 0, 0x4b4640, true);
    for (let i = -3; i <= 3; i++)
      m.box(
        u + i * 0.07 * dx,
        v + i * 0.07 * dy,
        dx,
        dy,
        0.039,
        0.43,
        0.191,
        0,
        0x776f63,
        true,
      );
  } else if (k % 5 === 0) {
    const [a, b] = along(axis, t, side * (r + 0.6 + width));
    if (!occupied(site, a, b) && !roadAt(site.axes, a, b))
      planting(m, a, b, 0.34);
  }
}
// Match the mesher's 8 m spans, diagonal and 20 cm end overlaps so paint
// stays on sloped carriageways even when the terrain changes gradient.
function roadZ(m: Mesh, axis: Axis, t: number, offset: number) {
  const n = Math.ceil(axis.len / 8),
    i = Math.floor((t * n) / axis.len);
  const low = i ? (i * axis.len) / n : -0.2,
    high = i + 1 === n ? axis.len + 0.2 : ((i + 1) * axis.len) / n;
  const a = (t - low) / (high - low),
    b = (offset / axis.r + 1) / 2;
  const z = (at: number, r: number) => {
    const [x, y] = along(axis, at, r);
    return m.z(x, y);
  };
  return (
    0.095 +
    z(low, -axis.r) * (1 - Math.max(a, b)) +
    z(high, axis.r) * Math.min(a, b) +
    Math.abs(a - b) * (a > b ? z(high, -axis.r) : z(low, axis.r))
  );
}
function paint(
  m: Mesh,
  axis: Axis,
  t: number,
  s: number,
  w: number,
  offset: number,
  col: number,
) {
  const vertex = (h: number, d: number) => {
    const [x, y] = along(axis, h, d);
    return [x, y, roadZ(m, axis, h, d)];
  };
  m.face(
    col,
    vertex(t - s, offset - w),
    vertex(t + s, offset - w),
    vertex(t + s, offset + w),
    vertex(t - s, offset + w),
  );
}
export function furnishRoad(
  m: Mesh,
  site: Site,
  axis: Axis,
  i: number,
  j: number,
  eco: boolean,
) {
  if (axis.len < 1) return;
  const count = Math.ceil(axis.len / (eco ? 2.2 : 1.25)),
    step = axis.len / count;
  const from =
    (i * size + size * 0.5 - axis.a[0]) * axis.dx +
    (j * size + size * 0.5 - axis.a[1]) * axis.dy;
  const first = Math.max(0, Math.floor((from - size) / step));
  for (let k = first; k < count && k * step < from + size; k++) {
    const t = step * (k + 0.5);
    const [x, y] = along(axis, t, 0);
    if (Math.floor(x / size) !== i || Math.floor(y / size) !== j) continue;
    if (roadAt(site.axes, x, y, axis, 0.15)) continue;
    for (const side of [-1, 1]) {
      if (axis.r >= 2.5) pavement(m, site, axis, t, step, side, eco);
      if (axis.r >= 3.5)
        paint(m, axis, t, 0.5 * step, 0.046, side * (axis.r - 0.28), 0xbcb7a6);
    }
    if (axis.r >= 3.5 && k % 4 < 2)
      paint(m, axis, t, 0.49 * step, 0.06, 0, 0xd4cdb7);
  }
}
export function lampPost(m: Mesh, lamp: Lamp, eco: boolean) {
  const {
    x,
    y,
    sign,
    axis: { dx, dy },
  } = lamp;
  const z = m.z(x, y);
  const box = (
    t: number,
    w: number,
    d: number,
    h: number,
    thickness: number,
    col: number,
  ) =>
    m.box(
      x + sign * dy * t,
      y - sign * dx * t,
      dx,
      dy,
      w,
      d,
      z + h,
      thickness,
      col,
    );
  box(0, 0.165, 0.165, 6.95, 7.2, 0x89867d);
  box(0, 0.33, 0.33, 0.58, 0.71, 0x69645a);
  box(0, 0.183, 0.183, 1.25, 0.17, 0xdbc371);
  box(0, 0.184, 0.184, 1.08, 0.16, 0x393938);
  box(0, 1.18, 0.09, 6.38, 0.085, 0x524f46);
  box(0.83, 0.084, 1.76, 6.9, 0.078, 0x797b79);
  box(1.74, 0.34, 0.73, 6.93, 0.125, 0x565a59);
  box(1.74, 0.3, 0.64, 6.81, 0.038, 0x1e7d7b0);
  if (eco || !lamp.next) return;
  const { x: u, y: v } = lamp.next;
  const end = m.z(u, v);
  for (const offset of [-0.45, 0.45]) {
    const point = (a: number, d: number) => [
      x + (u - x) * a + dx * offset,
      y + (v - y) * a + dy * offset,
      z + (end - z) * a + 6.4 - 2.4 * a * (1 - a) + d,
    ];
    for (let i = 0; i < 8; i++)
      m.face(
        0x292727,
        point(i / 8, 0),
        point(i / 8, 0.037),
        point((i + 1) / 8, 0.037),
        point((i + 1) / 8, 0),
      );
  }
}
