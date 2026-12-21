import type { Mesh } from "./street-detail-mesh";

const steel = 0x555b5e;
const trim = 0xbdbdb6;

// The cylinder axis runs east-west, above the collector's upper manifold.
function storage(
  m: Mesh,
  x: number,
  y: number,
  z: number,
  near: boolean,
  color: number,
) {
  const n = near ? 16 : 8;
  const ring = (offset: number, r: number) =>
    Array.from({ length: n }, (_, i) => {
      const angle = (2 * Math.PI * i) / n;
      return [x + offset, y + r * Math.cos(angle), z + r * Math.sin(angle)];
    });
  function sleeve(offset: number, half: number, r: number, tone: number) {
    const a = ring(offset - half, r),
      b = ring(offset + half, r);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      m.face(tone, a[i], a[j], b[j], b[i], a[i][2] < z ? 0.79 : 1);
    }
    return [a, b];
  }
  const [left, right] = sleeve(0, 0.76, 0.263, color);
  for (let k = 1; k < n - 2; k += 2) {
    m.face(color, left[0], left[k + 2], left[k + 1], left[k], 0.82);
    m.face(color, right[0], right[k], right[k + 1], right[k + 2], 0.91);
  }
  if (near)
    for (const sign of [-1, 1]) {
      sleeve(sign * 0.646, 0.019, 0.27, steel);
      const sx = x + sign * 0.758;
      m.box(sx, y, 1, 0, 0.09, 0.078, z + 0.039, 0.078, steel);
      // Insulated circulation pipes bend down to the upper manifold.
      const px = x + sign * 0.8;
      m.box(px, y, 1, 0, 0.044, 0.044, z, 0.485, 0x888c89);
      m.box(px, y - 0.224, 1, 0, 0.044, 0.49, z - 0.454, 0.044, steel);
    }
}

// Place one row in a 1.15 m per module by 2.8 m allocation. Rising
// northward (+Y) keeps the glass aimed south independently of roof yaw.
export function solar(
  m: Mesh,
  x: number,
  y: number,
  z: number,
  seed: number,
  count: number,
  heater: boolean,
  near: boolean,
) {
  const variant = seed >>> 0;
  const slope = heater ? 0.41 : 0.21 + (variant % 5) * 0.019;
  const front = heater ? -1.18 : -1.06,
    back = heater ? 0.55 : 1.06;
  const height = (t: number) =>
    z + 0.31 + ((variant >>> 4) % 4) * 0.045 + (t - front) * slope;
  const glass = heater
    ? 0x284669
    : [0x273c50, 0x304466, 0x273349, 0x36495e][variant % 4];

  function post(cx: number, t: number, top: number) {
    const cy = y + t;
    if (near) {
      m.box(cx, cy, 1, 0, 0.18, 0.18, z + 0.105, 0.105, 0x9a958a);
      m.box(cx, cy, 1, 0, 0.052, 0.052, top, top - z - 0.105, steel);
    } else {
      // Open angle iron, two intersecting flanges.
      m.face(
        steel,
        [cx - 0.034, cy, z],
        [cx + 0.034, cy, z],
        [cx + 0.034, cy, top],
        [cx - 0.034, cy, top],
      );
      m.face(
        steel,
        [cx, cy - 0.034, z],
        [cx, cy + 0.034, z],
        [cx, cy + 0.034, top],
        [cx, cy - 0.034, top],
      );
    }
  }
  for (let i = 0; i < count; i++) {
    const cx = x + (i - (count - 1) / 2) * 1.13;
    function plate(
      tone: number,
      west: number,
      east: number,
      south: number,
      north: number,
      dz: number,
    ) {
      const corners = [
        [cx + west, y + south, height(south) + dz],
        [cx + east, y + south, height(south) + dz],
        [cx + east, y + north, height(north) + dz],
        [cx + west, y + north, height(north) + dz],
      ];
      m.face(tone, corners[0], corners[1], corners[2], corners[3]);
      return corners;
    }
    const rim = plate(trim, -0.55, 0.55, front, back, 0);
    const under = rim.map(([a, b, h]) => [a, b, h - 0.065]);
    for (let j = 0; j < 4; j++) {
      const k = (j + 1) % 4;
      m.face(trim, under[j], under[k], rim[k], rim[j], 0.73);
    }
    m.face(steel, under[3], under[2], under[1], under[0]);
    plate(glass, -0.516, 0.516, front + 0.04, back - 0.04, 0.008);
    if (near) {
      const divisions = heater ? 13 : 6;
      for (let j = 1; j < divisions; j++) {
        const u = 1.032 * (j / divisions - 0.5);
        plate(
          heater ? 0x35557d : 0x657486,
          u - 0.006,
          u + 0.006,
          front + 0.04,
          back - 0.04,
          0.012,
        );
      }
      if (!heater)
        for (let j = 1; j < 12; j++) {
          const t = front + 0.04 + ((back - front - 0.08) * j) / 12;
          plate(0x555f70, -0.516, 0.516, t - 0.005, t + 0.005, 0.013);
        }
    }
    for (const sign of [-1, 1]) {
      if (heater && (i === 0) !== (sign === -1)) continue;
      for (const t of [front + 0.16, back - 0.16])
        post(cx + sign * 0.33, t, height(t) - 0.064);
    }
  }
  if (heater) {
    m.box(
      x,
      y + back + 0.033,
      1,
      0,
      2.21,
      0.068,
      height(back) - 0.002,
      0.071,
      steel,
    );
    const axis = height(back) + 0.45;
    for (const sign of [-1, 1]) post(x + sign * 0.55, 0.96, axis - 0.25);
    storage(m, x, y + 0.96, axis, near, variant & 4 ? 0xc9c6bc : 0xa3aaab);
  }
}
