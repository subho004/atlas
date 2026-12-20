import { cellSize } from "../coverage";
import { buildingUseHint } from "./roof-layout";
import type { District } from "./navigation/obstacles";
import { nearest } from "./navigation/landing";
import { occupied, seed, size, type Site } from "./street-detail-sites";
import type { Mesh } from "./street-detail-mesh";
const cloth = [0x6b867d, 0x994234, 0x286271, 0x4b5246, 0xb16e40, 0x465d77];
const stucco = [0xd4c6aa, 0x99877c, 0x948b7c, 0xbfa487, 0xaca590];
type Box = (
  along: number,
  out: number,
  w: number,
  d: number,
  top: number,
  h: number,
  c: number,
) => void;
function balcony(box: Box, z: number, w: number, color: number, eco: boolean) {
  box(0, 0.43, w, 0.93, z, 0.18, color);
  box(0, 0.87, w, 0.061, z + 1, 0.056, 0x484744);
  box(0, 0.87, w, 0.042, z + 0.22, 0.046, 0x514f48);
  for (const side of [-1, 1]) {
    box(side * (w / 2 - 0.03), 0.45, 0.06, 0.88, z + 1, 0.056, 0x484744);
    box(side * (w / 2 - 0.03), 0.87, 0.062, 0.06, z + 1, 1, 0x494846);
  }
  if (!eco) {
    const n = Math.ceil(w / 0.22);
    for (let k = 1; k < n; k++)
      box(w * (k / n - 0.5), 0.87, 0.026, 0.03, z + 0.97, 0.76, 0x514f48);
  }
}
function door(box: Box, z: number, w: number, kind: number, eco: boolean) {
  const metal = kind % 3 === 0;
  const width = Math.min(w * 0.9, metal ? 3 : 1.36);
  const top = z + 2.29;
  box(0, 0.044, width + 0.19, 0.12, top + 0.1, 2.49, 0x554e41);
  box(0, 0.116, width, 0.046, top, 2.43, metal ? 0x86837a : 0x735039);
  box(0, 0.17, width + 0.26, 0.35, z + 0.135, 0.24, 0x978d7f);
  if (metal) {
    for (let i = 1; i <= (eco ? 5 : 13); i++)
      box(
        0,
        0.144,
        width,
        0.02,
        top - (2 * i) / (eco ? 5 : 13),
        0.025,
        0x545353,
      );
  } else {
    for (const side of [-1, 1]) {
      box(
        width * 0.24 * side,
        0.15,
        width * 0.398,
        0.032,
        top - 0.09,
        1.07,
        0x48443d,
      );
      box(
        width * 0.24 * side,
        0.15,
        width * 0.398,
        0.032,
        top - 1.24,
        0.8,
        0x553e2b,
      );
      box(0.072 * side, 0.184, 0.034, 0.045, z + 1.14, 0.28, 0xc9ab73);
    }
  }
}
function frontage(
  mesh: Mesh,
  site: Site,
  lot: District["buildings"][number],
  index: number,
  i: number,
  j: number,
  roof: number,
  eco: boolean,
) {
  const { ring, height } = lot;
  const [x, y] = ring[index],
    [u, v] = ring[(index + 1) % ring.length];
  if ((x === u && x % cellSize === 0) || (y === v && y % cellSize === 0))
    return;
  const len = Math.hypot(u - x, v - y);
  if (len < 2.8 || height < 2.8) return;
  const dx = (u - x) / len,
    dy = (v - y) / len;
  const n = Math.max(1, Math.round(len / 3)),
    w = len / n;
  const floors = Math.max(1, Math.round(height / 3)),
    h = height / floors;
  const style = seed(ring[0][0], ring[0][1]);
  const hint = buildingUseHint(ring);
  const works = hint === "industry";
  const office =
    hint === "office" || (!hint && height >= 19 && len >= 16 && style % 5 < 3);
  const campus = hint === "institution";
  const shade = stucco[style % stucco.length];
  const centre = Math.floor(
    ((i * size + size / 2 - x) * dx) / w + ((j * size + size / 2 - y) * dy) / w,
  );
  for (
    let bay = Math.max(0, centre - 13);
    bay < Math.min(n, centre + 14);
    bay++
  ) {
    const a = x + dx * w * (bay + 0.5),
      b = y + dy * w * (bay + 0.5);
    if (
      Math.floor(a / size) !== i ||
      Math.floor(b / size) !== j ||
      occupied(site, a + dy * 0.65, b - dx * 0.65)
    )
      continue;
    let gap = Infinity,
      roadWidth = 0;
    const p = { x: 0, y: 0 };
    for (const road of site.axes) {
      nearest(a, b, road.a, road.b, p);
      const d = Math.hypot(p.x - a, p.y - b);
      if ((p.x - a) * dy - (p.y - b) * dx > d * 0.55 && d - road.r < gap) {
        gap = d - road.r;
        roadWidth = 2 * road.r;
      }
    }
    if (gap > 22 || gap < -0.15) continue;
    const box: Box = (t, o, width, depth, top, r, c) =>
      mesh.box(
        a + dx * t + dy * o,
        b + dy * t - dx * o,
        dx,
        dy,
        width,
        depth,
        top,
        r,
        c,
      );
    const floor = mesh.z(a, b);
    if (!eco && gap > 0.4) {
      const fascia = cloth[style % cloth.length];
      if (style % 3 !== 0) {
        const projection = style % 2 === 0 ? 0.24 : 0.11;
        const height = roof - floor;
        box(
          -w * 0.46,
          projection * 0.5,
          0.23,
          projection,
          roof + 0.13,
          height + 0.27,
          style % 4 === 0 ? fascia : shade,
        );
        if (bay === n - 1)
          box(
            w * 0.46,
            projection * 0.5,
            0.23,
            projection,
            roof + 0.13,
            height + 0.27,
            shade,
          );
      }
      if (bay === 0 && style % 3 === 0) {
        box(
          -w * 0.41,
          0.1,
          0.096,
          0.11,
          roof + 0.12,
          roof - floor + 0.08,
          0x7d7d73,
        );
        for (let level = floor + 0.7; level < roof; level += 2.96)
          box(-w * 0.41, 0.11, 0.14, 0.14, level, 0.067, 0x46453d);
      }
      box(0, 0.08, w, 0.38, roof + 0.28, 0.39, style % 2 ? shade : fascia);
      box(0, 0.14, w, 0.53, roof + 0.34, 0.089, shade);
    }
    const shop =
      !hint &&
      !office &&
      roadWidth >= 6 &&
      gap < 8 &&
      len >= 5 &&
      style % 5 < (roadWidth >= 9 ? 3 : 1);
    const entry = bay === Math.floor(n / 2);
    const publicFace = office || campus;
    if (gap > 0.55 && (publicFace || (shop && (bay + style) % 3 !== 0))) {
      const lintel = Math.min(floor + 2.55, roof - 0.1);
      const metal = campus ? 0x756452 : 0x373f45;
      const glass = [0x415660, 0x475b60, 0x3b4d59, 0x51595b][(style + bay) % 4];
      const bottom = floor + (entry ? 0.04 : campus ? 0.77 : 0.29);
      box(0, 0.049, w - 0.14, 0.11, lintel, lintel - bottom, glass);
      box(0, 0.138, 0.058, 0.074, lintel, lintel - bottom, metal);
      box(0, 0.11, w, 0.12, lintel - 0.38, 0.059, metal);
      box(
        0,
        0.28,
        w,
        0.65,
        lintel + 0.15,
        0.17,
        shop ? cloth[style % cloth.length] : shade,
      );
      if (!eco) {
        for (const sign of [-1, 1]) {
          box(
            sign * (w * 0.5 - 0.065),
            0.1,
            0.13,
            0.24,
            lintel,
            lintel - floor,
            metal,
          );
          if (entry)
            box(sign * 0.105, 0.19, 0.035, 0.07, floor + 1.34, 0.53, 0xb2ada3);
        }
        if (!entry) box(0, 0.1, w - 0.19, 0.24, bottom, bottom - floor, shade);
      }
    } else if (
      gap > 0.8 &&
      (bay === style % n || shop || (works && bay % 3 === 1))
    ) {
      door(box, floor, w, shop || works ? 0 : style, eco);
      const color = shop ? cloth[style % cloth.length] : shade;
      box(0, 0.44, w - 0.07, 0.97, floor + 2.57, 0.11, color);
      box(0, 0.91, w - 0.07, 0.058, floor + 2.47, 0.18, color);
      if (shop && !eco)
        for (let k = 0; k < 6; k++)
          box(
            w * (k / 6 - 0.425),
            0.949,
            w / 12,
            0.016,
            floor + 2.46,
            0.16,
            0xe9d6b5,
          );
    } else if (!eco && gap > 0.1) {
      box(0, 0.044, w, 0.11, floor + 0.4, 0.52, 0x776c5f);
      if (style % 4 === 2 && bay % 2 === 0)
        box(0, 0.12, w * 0.8, 0.31, floor + 2.49, 0.109, shade);
    }
    for (let f = 1; f < Math.min(floors, eco ? 3 : 6); f++) {
      const z = roof - (floors - f) * h;
      if (z < floor + 2.6) continue;
      if (publicFace || works) {
        if (!eco || f === 1)
          box(0, 0.11, w, 0.3, z + 0.14, 0.22, works ? 0x746d66 : shade);
        if (!eco && office && f < 4)
          box(w * 0.47, 0.16, 0.095, 0.33, z + h, h, 0x777a7a);
      } else if (gap > 1.15 && bay % 3 === style % 3 && style % 5 !== 0)
        balcony(box, z, w * 0.94, shade, eco);
      else if (style % 4 === 1 && f === 1)
        box(0, 0.062, w, 0.145, z, 0.18, shade);
      else if (!eco && style % 4 === 2 && (bay + f) % 3 !== 0)
        box(0, 0.14, w * 0.82, 0.32, z + h * 0.87, 0.11, shade);
    }
  }
}
export function facades(
  mesh: Mesh,
  site: Site,
  i: number,
  j: number,
  eco: boolean,
) {
  for (const lot of site.lots) {
    const roof =
      lot.height +
      lot.ring.reduce((h, [x, y]) => Math.max(h, mesh.z(x, y)), -Infinity);
    for (let k = 0; k < lot.ring.length; k++)
      frontage(mesh, site, lot, k, i, j, roof, eco);
  }
}
