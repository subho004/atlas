import { ground } from "./terrain";
export type Mesh = ReturnType<typeof streetMesh>;
export function streetMesh(grid: number[][]) {
  const xyz: number[] = [],
    rgb: number[] = [],
    indices: number[] = [];
  const z = (x: number, y: number) => ground(grid, x, y);
  function face(
    color: number,
    a: number[],
    b: number[],
    c: number[],
    d: number[],
    shade = 1,
  ) {
    const start = xyz.length / 3;
    const r = (color >> 16) & 255,
      g = (color >> 8) & 255,
      bv = color & 255;
    for (const point of [a, b, c, d]) {
      xyz.push(point[0], point[1], point[2]);
      rgb.push(
        Math.min(255, r * shade),
        Math.min(255, g * shade),
        Math.min(255, bv * shade),
        color > 0xffffff ? 255 : 0,
      );
    }
    indices.push(start, start + 1, start + 2, start, start + 2, start + 3);
  }
  function box(
    x: number,
    y: number,
    dx: number,
    dy: number,
    w: number,
    d: number,
    base: number,
    h: number,
    col: number,
    slope = false,
  ) {
    const point = (u: number, v: number) => {
      const a = x + dx * u - dy * v,
        b = y + dy * u + dx * v;
      return [a, b, base + (slope ? z(a, b) : 0)];
    };
    const top = [
      point(-w / 2, -d / 2),
      point(w / 2, -d / 2),
      point(w / 2, d / 2),
      point(-w / 2, d / 2),
    ];
    const bottom = top.map(([u, v, t]) => [u, v, t - h]);
    face(col, top[0], top[1], top[2], top[3]);
    if (h <= 0) return;
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      face(col, bottom[i], bottom[j], top[j], top[i], 0.86);
    }
    if (!slope) face(col, bottom[3], bottom[2], bottom[1], bottom[0], 0.65);
  }
  return { xyz, rgb, indices, face, box, z };
}
