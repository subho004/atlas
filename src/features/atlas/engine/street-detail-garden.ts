import type { Mesh } from "./street-detail-mesh";
import { openGround, seed, size, type Site } from "./street-detail-sites";
import { planting } from "./street-detail-road";

function branch(m: Mesh, from: number[], to: number[], width: number) {
  for (let i = 0; i < 3; i++) {
    const angle = (i * Math.PI) / 3;
    const point = ([x, y, z]: number[], r: number) => [
      x + r * Math.cos(angle),
      y + r * Math.sin(angle),
      z,
    ];
    m.face(
      0x574534,
      point(from, -width),
      point(from, width),
      point(to, width * 0.48),
      point(to, -width * 0.48),
    );
  }
}
const shades = [0x495f29, 0x536934, 0x697b3d, 0x748347, 0x586539];
function crown(
  m: Mesh,
  x: number,
  y: number,
  z: number,
  r: number,
  tone: number,
  eco: boolean,
) {
  const n = eco ? 6 : 9;
  const point = (k: number, h: number) => {
    const a = ((k % n) * Math.PI * 2) / n + h * 0.46;
    const radius =
      r *
      [0.09, 0.98, 0.84, 0.15][h] *
      (0.81 + 0.23 * Math.sin(tone + a * 3 + h));
    return [
      x + radius * Math.cos(a),
      y + radius * Math.sin(a),
      z + r * (h - 1.5) * 0.55 + 0.18 * r * Math.sin(4 * a + h),
    ];
  };
  for (let k = 0; k < n; k++)
    for (let h = 0; h < 3; h++) {
      const color = shades[(tone + k + h) % shades.length];
      const a = point(k, h),
        b = point(k + 1, h),
        c = point(k + 1, h + 1),
        d = point(k, h + 1);
      m.face(color, a, b, c, d, 0.64 + 0.18 * h);
      if (!eco && h === 1) {
        const leaf = (u: number[], v: number[], t: number) =>
          u.map((p, i) => p + (v[i] - p) * t);
        for (let j = 0; j < 5; j++) {
          const p = leaf(a, b, j * 0.2),
            q = leaf(d, c, j * 0.2);
          const s = leaf(p, q, 0.25 * Math.sin(tone + j + k) + 0.4);
          const end = leaf([x, y, z], s, 1.26 + 0.16 * Math.cos(k * j + tone));
          end[2] -= r * (0.11 + 0.18 * Math.sin(k + j));
          const widen = (p: number[], t: number) =>
            p.map((v, i) => v + (a[i] - b[i]) * t);
          m.face(
            shades[(tone + j + k) % 5],
            widen(s, -0.23),
            widen(s, 0.23),
            widen(end, 0.1),
            widen(end, -0.1),
          );
        }
      }
    }
}
function sapling(m: Mesh, x: number, y: number, eco: boolean) {
  const k = seed(x, y),
    z = m.z(x, y),
    height = 3.5 + (k % 33) / 10;
  const fork = [x + 0.1, y - 0.08, z + height * 0.42];
  branch(m, [x, y, z - 0.08], fork, height * 0.032);
  for (let i = 0; i < 5; i++) {
    const a = k + i * 2.4,
      d = i ? height * (0.19 + 0.073 * Math.sin(i + k)) : 0;
    const u = x + d * Math.cos(a),
      v = y + d * Math.sin(a),
      w = z + height * (i ? 0.78 + 0.076 * Math.sin(i + k) : 1.01);
    const joint = [
      x + d * Math.cos(a) * 0.48,
      y + d * Math.sin(a) * 0.48,
      z + height * 0.65,
    ];
    branch(m, fork, joint, height * 0.016);
    branch(m, joint, [u, v, w], height * 0.012);
    crown(m, u, v, w, height * (0.24 + 0.05 * Math.cos(i + k)), k + i, eco);
  }
}
export function garden(
  m: Mesh,
  site: Site,
  i: number,
  j: number,
  eco: boolean,
) {
  for (const [x, y] of site.trees) sapling(m, x, y, eco);
  if (!site.axes.length) return;
  for (let a = 0; a < 8; a++)
    for (let b = 0; b < 8; b++) {
      const u = i * size + a * 4,
        v = j * size + b * 4;
      const k = seed(u, v);
      const x = u + (k % 41) * 0.095,
        y = v + ((k >>> 14) % 39) * 0.1;
      if (!openGround(site, x, y, 2.3)) continue;
      if (k % 5 === 0) {
        const r = 0.46 + (k % 42) * 0.01;
        crown(m, x, y, m.z(x, y) + r * 0.48, r, k, eco);
        if (!eco)
          for (let l = 0; l < 3; l++) {
            const a = l * 2.1 + k;
            crown(
              m,
              x + 0.56 * r * Math.cos(a),
              y + 0.56 * r * Math.sin(a),
              m.z(x, y) + r * 0.27,
              r * 0.7,
              k + l + 1,
              true,
            );
          }
      }
      if (!eco && k % 4 !== 0) {
        for (let n = 0; n < 3; n++)
          planting(
            m,
            x + 0.53 * Math.sin(k + n),
            y + 0.48 * Math.cos(k + n),
            0.24 + 0.16 * Math.cos(n + k),
          );
      }
    }
}
