import type { Mesh } from "./street-detail-mesh";

type Kind = "stairs" | "lift" | "hvac" | "vents" | "terrace";

const steel = 0x868987,
  concrete = 0xaba599,
  grille = 0x393e40;
const finishes = [0xc6bca7, 0xb9b4a6, 0xd8cdbb, 0xc6c9bf, 0xb4a392, 0xc7b09b];
const washing = [0x8b4741, 0xbeb6a1, 0x586982, 0x526159, 0xd2c7bb, 0xab8247];

// All dimensions are in metres relative to the flat roof plane.
export function services(
  m: Mesh,
  x: number,
  y: number,
  z: number,
  dx: number,
  dy: number,
  seed: number,
  kind: Kind,
  near: boolean,
  onStairs = false,
) {
  let state = seed | 0;
  function pick(n: number) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return (state >>> 8) % n;
  }
  function point(u: number, v: number, h: number) {
    return [x + dx * u - dy * v, y + dy * u + dx * v, z + h];
  }
  function box(
    u: number,
    v: number,
    b: number,
    w: number,
    d: number,
    h: number,
    tone: number,
  ) {
    m.box(
      x + dx * u - dy * v,
      y + dy * u + dx * v,
      dx,
      dy,
      w,
      d,
      z + b + h,
      h,
      tone,
    );
  }
  // Tapered round duct, planter or fan rim.
  function drum(
    u: number,
    v: number,
    b: number,
    r: number,
    t: number,
    h: number,
    side: number,
    cap: number,
  ) {
    const n = near ? 10 : 6;
    const bottom = [],
      top = [];
    for (let j = 0; j < n; j++) {
      const a = (2 * Math.PI * j) / n,
        c = Math.cos(a),
        s = Math.sin(a);
      bottom.push(point(u + r * c, v + r * s, b));
      top.push(point(u + t * c, v + t * s, b + h));
    }
    for (let j = 0; j < n; j++) {
      const k = (j + 1) % n;
      m.face(side, bottom[j], bottom[k], top[k], top[j]);
    }
    for (let j = 1; j < n - 1; j += 2)
      m.face(cap, top[0], top[j], top[j + 1], top[j + 2]);
  }
  if (kind === "terrace") {
    const h = 1.65 + 0.05 * pick(5);
    for (const u of [-1.56, 1.56]) {
      box(u, 0.72, 0, 0.052, 0.052, h, steel);
      if (near) box(u, 0.72, 0, 0.22, 0.22, 0.16, concrete);
    }
    box(0, 0.72, h - 0.045, 3.12, 0.019, 0.02, grille);
    for (let i = 0; i < 4; i++) {
      const u = -1.09 + i * 0.72,
        drop = 0.43 + pick(7) * 0.076,
        tone = washing[pick(washing.length)];
      const a = point(u - 0.3, 0.72, h - 0.026),
        b = point(u + 0.3, 0.72, h - 0.026);
      const bottom = h - drop;
      const c = point(u - 0.29, 0.66, bottom),
        d = point(u + 0.29, 0.7, bottom);
      if (near) {
        const p = point(u, 0.72, h - 0.026),
          q = point(u + 0.024, 0.61, bottom + 0.035);
        m.face(tone, c, q, p, a, 0.85);
        m.face(tone, q, d, b, p);
      } else m.face(tone, c, d, b, a);
    }
    const pots = 2 + pick(2);
    for (let i = 0; i < pots; i++) {
      const u = -1.4 + i * 0.78;
      if (!near) {
        box(u, -1, 0, 0.36, 0.36, 0.34, 0x955e47);
        box(u, -1, 0.34, 0.36, 0.36, 0.34, 0x606f46);
        continue;
      }
      drum(u, -1, 0, 0.15, 0.23, 0.34, 0x985f45, 0x493e35);
      for (let j = 0; j < 9; j++) {
        const a = 2.4 * j,
          l = 0.18 + 0.09 * (j % 3),
          c = Math.cos(a),
          s = Math.sin(a);
        const t = 0.55 + 0.045 * j;
        m.face(
          j % 2 ? 0x5c7047 : 0x768457,
          point(u, -1, 0.34),
          point(
            u + c * l * 0.45 - s * 0.066,
            -1 + s * l * 0.45 + c * 0.066,
            t - 0.09,
          ),
          point(u + c * l, -1 + s * l, t),
          point(
            u + c * l * 0.45 + s * 0.066,
            -1 + s * l * 0.45 - c * 0.066,
            t - 0.09,
          ),
        );
      }
    }
    return;
  }
  if (kind === "vents") {
    const h = 0.76 + 0.13 * pick(6),
      r = 0.31 + 0.04 * pick(4);
    for (const u of [-0.89, 0.89]) {
      box(u, 0, 0, 1.04, 1.04, 0.17, concrete);
      drum(u, 0, 0.17, r, r, h - 0.17, steel, grille);
      drum(u, 0, h, r * 0.74, r * 0.74, 0.17, grille, grille);
      drum(u, 0, h + 0.17, r + 0.16, r * 0.55, 0.24, 0xa1a3a2, steel);
      if (near)
        drum(u, 0, h - 0.075, r + 0.035, r + 0.035, 0.06, 0x686f72, steel);
    }
    return;
  }
  if (kind === "hvac") {
    const height = 0.99 + 0.08 * pick(6),
      tone = finishes[pick(finishes.length)];
    for (const v of [-0.76, 0.76]) box(0, v, 0, 3.48, 0.22, 0.2, concrete);
    box(0, 0, 0.2, 3.2, 2.1, height, tone);
    for (const u of [-0.76, 0.76]) {
      drum(u, 0, height + 0.2, 0.61, 0.6, 0.16, steel, grille);
      if (near) {
        drum(u, 0, height + 0.36, 0.12, 0.12, 0.045, steel, steel);
        for (let i = -3; i <= 3; i++)
          box(
            u,
            0.15 * i,
            height + 0.359,
            2 * Math.sqrt(0.36 - (0.15 * i) ** 2),
            0.021,
            0.017,
            steel,
          );
      }
    }
    if (near)
      for (const v of [-1.055, 1.055]) {
        box(0, v, 0.34, 2.96, 0.018, height - 0.28, grille);
        for (let i = -2; i <= 2; i++)
          box(0.56 * i, v, 0.34, 0.045, 0.035, height - 0.28, steel);
      }
    return;
  }
  const lift = kind === "lift";
  const w = lift ? 3.4 : 2.42 + pick(5) * 0.18,
    d = lift ? 2.46 : 1.96 + pick(4) * 0.12;
  const h = lift ? 2.76 : onStairs ? 2.24 : 2.24 + pick(4) * 0.09;
  const door = (pick(2) ? 1 : -1) * (w / 2 - 0.73);
  const wall = finishes[pick(finishes.length)];
  const face = -d / 2;
  box(0, 0, 0, w, d, h, wall);
  box(0, 0, h, w + 0.26, d + 0.28, 0.14, concrete);
  box(door, face - 0.025, 0, 0.94, 0.06, 2.04, pick(2) ? 0x5a605e : 0x624e44);
  if (near) {
    box(0, 0, 0, w + 0.018, d + 0.018, 0.15, 0x8b8579);
    box(door, face - 0.2, 0, 1.09, 0.32, 0.095, concrete);
    box(door + 0.35, face - 0.08, 1, 0.055, 0.06, 0.17, steel);
    for (const side of [-1, 1])
      box(door + side * 0.489, face - 0.042, 0, 0.044, 0.08, 2.09, grille);
    box(door, face - 0.042, 2.04, 1.02, 0.08, 0.05, grille);
    for (const z of [0.29, 0.95, 1.61])
      box(door, face - 0.067, z, 0.79, 0.028, 0.024, 0x4a433b);
    box(-door, face - 0.018, 1.54, 0.66, 0.04, 0.4, grille);
    for (let i = 0; i < 4; i++)
      box(-door, face - 0.048, 1.57 + i * 0.09, 0.68, 0.056, 0.033, steel);
    box(0, 0, h + 0.14, w + 0.12, d + 0.13, 0.024, 0xbdb8aa);
    box(w / 2 + 0.045, d * 0.34, 0, 0.09, 0.09, h, 0x978f7c);
  }
  if (lift) {
    box(0.47, 0.24, h + 0.14, 1.22, 1, 0.51, 0xb7bab4);
    if (near) drum(0.47, 0.24, h + 0.65, 0.38, 0.38, 0.093, steel, grille);
  } else if (onStairs) {
    if (near) {
      // Feed the outlet over the rear edge of the tank slab into the downpipe.
      box(0, d / 2 + 0.19, 0, 0.065, 0.065, h + 0.31, 0x827e72);
      box(
        0,
        (d / 2 + 0.19 + 0.83) / 2,
        h + 0.28,
        0.065,
        d / 2 + 0.24 - 0.83,
        0.06,
        0x938c7b,
      );
    }
  } else if (seed % 7 === 1) {
    // Shallow concave reflector on a wall-side mast and a feed arm.
    const level = h + 0.63;
    if (!near) {
      box(0.57, 0.12, h + 0.14, 0.05, 0.05, 0.55, steel);
      const hex = [0, 1, 2, 3, 4, 5].map((i) => rim((i * 14) / 6, 0.33));
      m.face(0xc5c3b7, hex[0], hex[1], hex[2], hex[3]);
      m.face(0xc5c3b7, hex[0], hex[3], hex[4], hex[5]);
      return;
    }
    box(0.57, 0.16, h + 0.14, 0.17, 0.19, 0.08, concrete);
    box(0.57, 0.16, h + 0.22, 0.046, 0.046, 0.43, steel);
    box(0.57, -0.13, level - 0.036, 0.035, 0.64, 0.035, steel);
    box(0.57, -0.43, level - 0.02, 0.047, 0.044, 0.23, steel);
    box(0.57, -0.43, level + 0.19, 0.08, 0.104, 0.074, grille);
    function rim(i: number, r: number) {
      const angle = (i * Math.PI) / 7;
      const depth = r * r * 0.81;
      return point(
        0.57 + r * Math.cos(angle),
        0.12 + 0.57 * r * Math.sin(angle) - 0.82 * depth,
        level + 0.82 * r * Math.sin(angle) + 0.57 * depth,
      );
    }
    for (let i = 0; i < 14; i++) {
      m.face(
        0xc5c3b7,
        rim(i, 0.035),
        rim(i, 0.33),
        rim(i + 1, 0.33),
        rim(i + 1, 0.035),
      );
    }
  } else if (pick(4) === 0) {
    const top = h + 1.02;
    box(-0.65, 0.48, h + 0.14, 0.045, 0.045, 0.88, steel);
    if (near) {
      box(-0.65, 0.48, top - 0.08, 0.04, 0.7, 0.036, steel);
      for (let i = 0; i < 4; i++)
        box(
          -0.65,
          0.2 + 0.18 * i,
          top - 0.05,
          0.62 - 0.08 * i,
          0.018,
          0.015,
          steel,
        );
    }
  }
}
