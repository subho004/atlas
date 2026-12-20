import type { Mesh } from "./street-detail-mesh";

// One mould and support level per bank. Old replacement tanks can differ in colour.
const finishes = [
  0x292c30, 0x36383a, 0x20252d, 0x404145, 0x385e83, 0x356c98, 0x6795a9,
  0x30608a, 0xd1ac52, 0xc6a455, 0xd6cfb6, 0xbeb9a9,
];
const moulds = [
  // radius, height including hatch, number of moulded belts
  [0.46, 1.04, 3],
  [0.54, 1.32, 4],
  [0.59, 1.24, 3],
  [0.66, 1.54, 4],
] as const;

function circle(sides: number) {
  return Array.from({ length: sides }, (_, i) => {
    const angle = (2 * Math.PI * i) / sides;
    return [Math.cos(angle), Math.sin(angle)];
  });
}
const round = circle(12),
  simple = circle(8);

function cistern(
  m: Mesh,
  x: number,
  y: number,
  z: number,
  r: number,
  h: number,
  ribs: number,
  color: number,
  near: boolean,
  fade: number,
) {
  const shape = near ? round : simple;
  const ring = (radius: number, height: number) =>
    shape.map(([u, v]) => [x + u * radius, y + v * radius, z + height]);
  let bottom = ring(near ? r - 0.04 : r, 0);
  function band(radius: number, height: number, shade: number) {
    const top = ring(radius, height);
    for (let i = 0; i < shape.length; i++) {
      const j = (i + 1) % shape.length;
      m.face(color, bottom[i], bottom[j], top[j], top[i], shade * fade);
      // Interpolate azimuth across each quad, including the wrap at the seam.
      if (near) {
        const k = m.rgb.length;
        m.rgb[k - 13] = m.rgb[k - 1] = 90 + i * 6;
        m.rgb[k - 9] = m.rgb[k - 5] = 90 + (i + 1) * 6;
      }
    }
    bottom = top;
  }
  const shoulder = h - 0.23;
  if (near) {
    band(r, 0.07, 0.62);
    for (let i = 0; i < ribs; i++) {
      const mid = (shoulder * (i + 1)) / (ribs + 1);
      band(r, mid - 0.033, 0.93);
      band(r + 0.025, mid, 0.64);
      band(r, mid + 0.032, 1.12);
    }
  }
  band(r, shoulder, 0.98);
  if (near) band(r - 0.055, h - 0.145, 1.04);
  const lid = Math.min(0.24, r * 0.44);
  band(lid, h - (near ? 0.075 : 0), 1.09);
  if (near) {
    band(lid, h - 0.025, 0.56);
    band(lid - 0.018, h, 1.06);
  }
  // A convex fan in pairs of triangles shares the exact last ring.
  for (let i = 1; i < shape.length - 1; i += 2) {
    m.face(
      color,
      bottom[0],
      bottom[i],
      bottom[i + 1],
      bottom[i + 2],
      0.88 * fade,
    );
  }
}

// Local footprint per tank 1.68 × 1.90 m, with the service manifold on +Y.
export function water(
  m: Mesh,
  x: number,
  y: number,
  z: number,
  dx: number,
  dy: number,
  seed: number,
  count: number,
  near: boolean,
  onStairs = false,
) {
  let state = seed | 0;
  function pick(n: number) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return Math.floor((state * n) / 4294967296);
  }
  const [radius, height, ribs] =
    moulds[onStairs ? 0 : pick(10000) % moulds.length];
  const paint = pick(finishes.length);
  const elevated = !onStairs && pick(4) === 0;
  const lift = onStairs ? 0 : elevated ? 0.82 + pick(7) * 0.1 : pick(3) * 0.135;
  const slab = 2 * radius + 0.16;
  const top = z + lift;
  const pipe = 0xb8b5a7;
  function box(
    u: number,
    v: number,
    w: number,
    d: number,
    h: number,
    t: number,
    tone: number,
  ) {
    m.box(
      x + dx * u - dy * v,
      y + dy * u + dx * v,
      dx,
      dy,
      w,
      d,
      z + h,
      t,
      tone,
    );
  }
  for (let i = 0; i < count; i++) {
    const u = (i - (count - 1) / 2) * 1.68;
    const color =
      finishes[i > 0 && pick(7) === 0 ? pick(finishes.length) : paint];
    if (elevated) {
      for (const side of [-1, 1]) {
        if (near) {
          for (const end of [-1, 1])
            box(
              u + side * radius * 0.8,
              end * radius * 0.8,
              0.095,
              0.095,
              lift - 0.11,
              lift - 0.11,
              0x665b54,
            );
        } else
          box(
            u + side * radius * 0.8,
            0,
            0.12,
            1.6 * radius,
            lift - 0.11,
            lift - 0.11,
            0x716861,
          );
      }
    }
    if (lift) box(u, 0, slab, slab, lift, elevated ? 0.11 : lift, 0xaaa598);
    cistern(
      m,
      x + dx * u,
      y + dy * u,
      top,
      radius,
      height,
      ribs,
      color,
      near,
      0.94 + pick(13) / 100,
    );
    if (!near) continue;
    // Individual inlet riser and low outlet to the equalising pipe.
    box(u, -0.82, 0.04, 0.04, lift + height + 0.05, lift + height + 0.05, pipe);
    box(u, -0.59, 0.04, 0.5, lift + height + 0.09, 0.04, pipe);
    box(u, -0.36, 0.04, 0.04, lift + height + 0.05, 0.24, pipe);
    box(u, (0.79 + radius) / 2, 0.04, 0.84 - radius, lift + 0.16, 0.04, pipe);
  }
  if (near) {
    const span = (count - 1) * 1.68;
    box(0, 0.83, span + 0.055, 0.055, lift + 0.17, 0.055, pipe);
    box(-span / 2, 0.83, 0.055, 0.055, lift + 0.115, lift + 0.115, pipe);
  }
}
