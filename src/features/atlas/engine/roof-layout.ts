import { contains, seed } from "./street-detail-sites";
import type { Mesh } from "./street-detail-mesh";
import { solar } from "./roof-solar";
import { water } from "./roof-water";
import { services } from "./roof-services";

import hints from "./roof-profiles.json";
const profiles: Record<string, string> = hints;
export function buildingUseHint(ring: number[][]) {
  return profiles[
    Math.round(ring[0][0] * 100) + "," + Math.round(ring[0][1] * 100)
  ];
}

type Site = {
  x: number;
  y: number;
  dx: number;
  dy: number;
  w: number;
  d: number;
};
type Kind =
  Parameters<typeof services>[7] | "stairTank" | "tank" | "pv" | "heater";
type Item = Site & { kind: Kind; count: number; variant: number };

// Reject even a narrow notch crossing the pad. Corner tests alone miss these.
export function fits(ring: number[][], s: Site) {
  const { x, y, dx, dy } = s,
    w = s.w / 2 + 0.36,
    d = s.d / 2 + 0.36;
  if (!contains(ring, x, y)) return false;
  const last = ring[ring.length - 1];
  let a = (last[0] - x) * dx + (last[1] - y) * dy,
    b = (last[1] - y) * dx - (last[0] - x) * dy;
  for (const p of ring) {
    const u = (p[0] - x) * dx + (p[1] - y) * dy,
      v = (p[1] - y) * dx - (p[0] - x) * dy;
    if (
      Math.min(a, u) <= w &&
      Math.max(a, u) >= -w &&
      Math.min(b, v) <= d &&
      Math.max(b, v) >= -d &&
      Math.abs(a * v - b * u) <= w * Math.abs(v - b) + d * Math.abs(u - a)
    )
      return false;
    a = u;
    b = v;
  }
  return true;
}

function apart(a: Site, b: Site) {
  const x = b.x - a.x,
    y = b.y - a.y;
  const c = Math.abs(a.dx * b.dx + a.dy * b.dy),
    s = Math.abs(a.dx * b.dy - a.dy * b.dx);
  return (
    Math.abs(x * a.dx + y * a.dy) > (a.w + c * b.w + s * b.d) / 2 + 0.42 ||
    Math.abs(y * a.dx - x * a.dy) > (a.d + c * b.d + s * b.w) / 2 + 0.42
  );
}

function frame(ring: number[][]) {
  let dx = 0,
    dy = 0,
    longest = 0,
    sum = 0;
  let p = ring[ring.length - 1];
  for (const q of ring) {
    const x = q[0] - p[0],
      y = q[1] - p[1],
      l = x * x + y * y;
    if (l > longest) {
      longest = l;
      dx = x;
      dy = y;
    }
    sum += p[0] * q[1] - p[1] * q[0];
    p = q;
  }
  if (!longest || Math.abs(sum) < 72) return;
  dx /= Math.sqrt(longest);
  dy /= Math.sqrt(longest);
  let left = Infinity,
    right = -Infinity,
    low = Infinity,
    high = -Infinity;
  for (const [x, y] of ring) {
    const u = x * dx + y * dy,
      v = y * dx - x * dy;
    left = Math.min(left, u);
    right = Math.max(right, u);
    low = Math.min(low, v);
    high = Math.max(high, v);
  }
  return { dx, dy, left, right, low, high, area: Math.abs(sum / 2) };
}

// Inferred use profiles from footprint and measured or estimated height.
// No land-use claim is made about any specific address.
export function layout(ring: number[][], height: number, hsr: boolean) {
  const items: Item[] = [];
  const f = frame(ring);
  if (!f || height < 3.8) return items;
  const { dx, dy, left, right, low, high, area } = f;
  // Existing regional GLBs already own a stairwell and sometimes a collector here.
  if (
    !hsr &&
    height >= 6 &&
    area > 75 &&
    Math.trunc(ring[0][0] * 79 + ring[0][1] * 113) % 9 === 0
  )
    return items;
  const width = right - left,
    depth = high - low;
  if (Math.min(width, depth) < 3.2) return items;
  let state = seed(ring[0][0], ring[0][1]);
  function random() {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  }
  const use = buildingUseHint(ring);
  const campus = use === "institution";
  const large = area > 460 || campus,
    tower = height >= 24,
    flat = use === "industry" || (!use && area > 690 && height < 13);
  const commercial =
    use === "office" || (!use && large && random() < (tower ? 0.62 : 0.38));
  const apartment = use === "apartment" || campus || height > 12 || area > 205;
  const old = height < 10 && random() < 0.33;
  if (!use && random() < (height < 6 ? 0.5 : old ? 0.21 : 0.08)) return items;
  const su = random() < 0.5 ? 1 : -1,
    sv = random() < 0.5 ? 1 : -1;
  function place(kind: Kind, w: number, d: number, count = 1) {
    const sun = kind === "pv" || kind === "heater";
    const ww = sun ? Math.abs(dx) * w + Math.abs(dy) * d : w,
      dd = sun ? Math.abs(dx) * d + Math.abs(dy) * w : d;
    if (ww + 0.72 > width || dd + 0.72 > depth) return false;
    const variant = Math.floor(random() * 4294967296);
    const offset = sun ? 0 : items.length;
    const previous = items.at(-1);
    if (kind === "pv" && previous?.kind === "pv" && previous.count === count) {
      // Prefer a single array with a maintenance aisle between parallel rows.
      for (const sign of [1, -1]) {
        const row = { ...previous, y: previous.y + sign * 3.56 };
        if (
          fits(ring, row) &&
          items.every((t) => apart(row, t) || apart(t, row))
        ) {
          items.push(row);
          return true;
        }
      }
    }
    // Keep a service route through the middle of the terrace.
    const along = 0.24 + (variant % 73) / 100,
      across = 0.62 + ((variant >>> 9) % 35) / 100;
    // Edge first, then interior bays for irregular plots. Sun collectors favour the south.
    for (let i = 0; i < 13; i++) {
      const k = (i + offset) % 4;
      let a = i < 4 ? (k % 2 ? 1 : -1) : i === 4 ? 0 : random() * 1.8 - 0.9;
      let b = i < 4 ? (k < 2 ? -1 : 1) : i === 4 ? 0 : random() * 1.8 - 0.9;
      a *= sun ? (dy < 0 ? -1 : 1) : su;
      b *= sun ? (dx < 0 ? -1 : 1) : sv;
      const u = (left + right + a * (width - ww - 0.8) * along) / 2,
        v = (low + high + b * (depth - dd - 0.8) * across) / 2;
      const reverse =
        !sun &&
        b < 0 &&
        (kind === "stairs" || kind === "lift" || kind === "stairTank");
      const s = {
        x: u * dx - v * dy,
        y: u * dy + v * dx,
        dx: sun ? 1 : reverse ? -dx : dx,
        dy: sun ? 0 : reverse ? -dy : dy,
        w,
        d,
        kind,
        count,
        variant,
      };
      if (items.every((t) => apart(s, t) || apart(t, s)) && fits(ring, s)) {
        items.push(s);
        return true;
      }
    }
    return false;
  }
  const room = (type: Kind) => place(type, 3.8, 3.2);
  if (flat) {
    for (let i = 0; i < Math.min(5, area / 670); i++) room("vents");
  } else {
    const stacked =
      !apartment && !commercial && state % 4 === 1 && room("stairTank");
    if (!stacked && (tower || random() < (apartment ? 0.87 : 0.47)))
      room(tower ? "lift" : "stairs");
    if (!stacked && random() < (commercial ? 0.39 : 0.93)) {
      let count = tower
        ? 4
        : apartment
          ? random() < 0.54
            ? 2
            : 3
          : random() < 0.17
            ? 2
            : 1;
      while (count && !place("tank", count * 1.68, 1.9, count)) count--;
    }
    if (commercial || tower || large) room("hvac");
    if (commercial && area > 1000) room("hvac");
  }
  if (
    random() <
    (campus ? 0.79 : old ? 0.16 : large ? 0.57 : apartment ? 0.46 : 0.37)
  ) {
    if (!flat && !commercial && !tower && !campus && random() < 0.63)
      place("heater", 2.3, 2.8, 2);
    else {
      const n = large ? 6 : 2 + Math.floor(random() * 3);
      for (let i = 0; i < (large ? 3 : 1); i++) {
        let count = n;
        while (count && !place("pv", 1.15 * count, 2.8, count)) count--;
        if (!count) break;
      }
    }
  }
  if (!commercial && !flat && !tower && !campus && random() < 0.21)
    room("terrace");
  return items;
}

function parapet(
  m: Mesh,
  ring: number[][],
  z: number,
  near: boolean,
  value: number,
) {
  if (ring.length > 40) return;
  const h = 0.59 + (value % 31) * 0.01;
  const col = [0xc2baaa, 0xb1aa9e, 0xafa59a, 0xc9c4b8][value % 4];
  let p = ring[ring.length - 1];
  for (const q of ring) {
    const a = q[0] - p[0],
      b = q[1] - p[1],
      l = Math.hypot(a, b);
    if (
      l > 0.35 &&
      !(a === 0 && q[0] % 2048 === 0) &&
      !(b === 0 && q[1] % 2048 === 0)
    ) {
      const x = (p[0] + q[0]) / 2,
        y = (p[1] + q[1]) / 2;
      if (near) {
        m.box(x, y, a / l, b / l, l + 0.09, 0.14, z + h, h + 0.036, col);
        m.box(
          x,
          y,
          a / l,
          b / l,
          l + 0.14,
          0.195,
          z + h + 0.046,
          0.048,
          0xd3cbbc,
        );
      } else {
        m.face(
          col,
          [...p, z - 0.03],
          [...q, z - 0.03],
          [...q, z + h],
          [...p, z + h],
        );
      }
    }
    p = q;
  }
}
export function rooftop(
  m: Mesh,
  ring: number[][],
  z: number,
  height: number,
  hsr: boolean,
  near: boolean,
) {
  if (!hsr && height >= 5.8 && frame(ring))
    parapet(m, ring, z, near, seed(ring[0][0], ring[0][1]));
  for (const { x, y, dx, dy, kind, count, variant } of layout(
    ring,
    height,
    hsr,
  )) {
    const first = m.rgb.length;
    if (kind === "tank") water(m, x, y, z, dx, dy, variant, count, near);
    else if (kind === "pv" || kind === "heater")
      solar(m, x, y, z, variant, count, kind === "heater", near);
    else if (kind === "stairTank") {
      services(m, x, y, z, dx, dy, variant, "stairs", near, true);
      water(
        m,
        x,
        y,
        z + 2.38 + (near ? 0.024 : 0),
        dx,
        dy,
        variant,
        1,
        near,
        true,
      );
    } else services(m, x, y, z, dx, dy, variant, kind, near);
    const gloss =
      kind === "pv" ? 225 : kind === "heater" ? 167 : kind === "tank" ? 77 : 25;
    for (let i = first + 3; i < m.rgb.length; i += 4) {
      if (!m.rgb[i]) m.rgb[i] = gloss;
      // Darken contact seams at the slab without adding another draw.
      if (m.xyz[((i - 3) / 4) * 3 + 2] <= z + 0.025) {
        for (let k = 1; k <= 3; k++) m.rgb[i - k] *= 0.76;
      }
    }
  }
}
