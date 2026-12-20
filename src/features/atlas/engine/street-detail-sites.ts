import { cellSize } from "../coverage";
import { nearest } from "./navigation/landing";
import type { District } from "./navigation/obstacles";

export const size = 32;
export const key = (i: number, j: number) => i * 4096 + j;
const tile = (x: number) => Math.floor(x / size);
export function seed(x: number, y: number) {
  let a =
    Math.imul(Math.round(x * 100), 73856093) ^
    Math.imul(Math.round(y * 100), 19349663);
  a = Math.imul(a ^ (a >>> 16), 0x45d9f3b);
  return (a ^ (a >>> 16)) >>> 0;
}
export type Site = {
  axes: Axis[];
  paths: Axis[];
  trees: number[][];
  lots: District["buildings"];
  trunks: number[][];
  blocked: number[][][];
  lamps: Lamp[];
};
export type Axis = {
  a: number[];
  b: number[];
  r: number;
  dx: number;
  dy: number;
  len: number;
};
export type Lamp = {
  x: number;
  y: number;
  axis: Axis;
  sign: number;
  next?: Lamp;
};
export type Sites = Map<number, Site>;
export function siteAt(sites: Sites, x: number, y: number) {
  return sites.get(key(tile(x), tile(y)));
}
function cover(
  sites: Sites,
  line: number[][],
  pad: number,
  add: (site: Site) => void,
) {
  let west = Infinity,
    east = -Infinity,
    south = Infinity,
    north = -Infinity;
  for (const [x, y] of line) {
    west = Math.min(west, x);
    east = Math.max(east, x);
    south = Math.min(south, y);
    north = Math.max(north, y);
  }
  for (let i = tile(west - pad); i <= tile(east + pad); i++)
    for (let j = tile(south - pad); j <= tile(north + pad); j++) {
      const id = key(i, j);
      let site = sites.get(id);
      if (!site) {
        site = {
          axes: [],
          paths: [],
          trees: [],
          lots: [],
          trunks: [],
          blocked: [],
          lamps: [],
        };
        sites.set(id, site);
      }
      add(site);
    }
}
export function contains(ring: number[][], x: number, y: number) {
  let inRing = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i],
      b = ring[j];
    if (
      a[1] > y !== b[1] > y &&
      x < a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1])
    )
      inRing = !inRing;
  }
  return inRing;
}
export function roadAt(
  axes: Axis[],
  x: number,
  y: number,
  except?: Axis,
  margin = 0,
) {
  const p = { x: 0, y: 0 };
  return axes.some((axis) => {
    if (axis === except || axis.r < 1.5) return false;
    nearest(x, y, axis.a, axis.b, p);
    return (x - p.x) ** 2 + (y - p.y) ** 2 < (axis.r + margin) ** 2;
  });
}
export function occupied(site: Site, x: number, y: number) {
  return site.blocked.some((r) => contains(r, x, y));
}
export function along(axis: Axis, t: number, off: number) {
  const { a, dx, dy } = axis;
  return [a[0] + dx * t - dy * off, a[1] + dy * t + dx * off];
}
function addLamps(sites: Sites, axis: Axis, poles: number[][]) {
  const { a, len, r } = axis;
  if (r < 2.5 || len < 14) return;
  const sign = seed(a[0], a[1]) % 2 ? 1 : -1;
  const count = Math.max(1, Math.round(len / 25));
  let prev: Lamp | undefined;
  for (let n = 0; n < count; n++) {
    const [x, y] = along(axis, (len * (n + 0.5)) / count, sign * (r + 0.55));
    const site = siteAt(sites, x, y);
    if (
      !site ||
      Math.floor(x / cellSize) !==
        Math.floor((a[0] + axis.b[0]) / 2 / cellSize) ||
      Math.floor(y / cellSize) !== Math.floor((a[1] + axis.b[1]) / 2 / cellSize)
    )
      continue;
    if (
      roadAt(site.axes, x, y, axis, 1) ||
      occupied(site, x, y) ||
      site.trunks.some(([u, v]) => Math.hypot(x - u, y - v) < 1)
    ) {
      prev = undefined;
      continue;
    }
    const lamp = { x, y, axis, sign };
    site.lamps.push(lamp);
    poles.push([x, y]);
    if (prev) prev.next = lamp;
    prev = lamp;
  }
}
export function streetSites(data: District) {
  const sites: Sites = new Map();
  const axes: Axis[] = [];
  for (const { line, width = 0 } of data.roads) {
    if (width < 0.2) continue;
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1],
        b = line[i];
      const x = b[0] - a[0],
        y = b[1] - a[1],
        len = Math.hypot(x, y);
      if (len < 0.1) continue;
      const axis = { a, b, dx: x / len, dy: y / len, len, r: width / 2 };
      if (width < 3) {
        cover(sites, [a, b], width / 2 + 3, (s) => s.paths.push(axis));
        continue;
      }
      axes.push(axis);
      cover(sites, [a, b], width / 2 + 4, (s) => s.axes.push(axis));
    }
  }
  for (const lot of data.buildings)
    cover(sites, lot.ring, 3, (s) => {
      s.lots.push(lot);
      s.blocked.push(lot.ring);
    });
  for (const ring of data.water)
    cover(sites, ring, 3, (s) => s.blocked.push(ring));
  for (const trunk of data.trunks)
    cover(sites, [trunk], 2, (s) => s.trunks.push(trunk));
  const poles: number[][] = [];
  for (const axis of axes) addLamps(sites, axis, poles);
  const trees: number[][] = [];
  for (const [id, site] of sites) {
    if (!site.axes.length) continue;
    const i = Math.round(id / 4096),
      j = id - i * 4096;
    for (let row = 0; row < 3; row++)
      for (let col = 0; col < 3; col++) {
        const a = i * size + 4 + col * 11,
          b = j * size + 4 + row * 11;
        const hash = seed(a, b);
        if (hash % 3 === 0) continue;
        const x = a + (hash % 57) / 10 - 2.5,
          y = b + ((hash >>> 12) % 52) / 10 - 2.4;
        if (!data.inside?.(x, y) || !openGround(site, x, y, 3.6)) continue;
        if (!roadAt(site.axes, x, y, undefined, 14)) continue;
        if (site.trunks.some(([u, v]) => Math.hypot(x - u, y - v) < 5))
          continue;
        site.trees.push([x, y]);
        trees.push([x, y]);
      }
  }
  return { sites, poles, trees };
}

export function openGround(site: Site, x: number, y: number, margin: number) {
  if (occupied(site, x, y) || roadAt(site.axes, x, y, undefined, margin))
    return false;
  const p = { x: 0, y: 0 };
  for (const path of site.paths) {
    nearest(x, y, path.a, path.b, p);
    if (Math.hypot(x - p.x, y - p.y) < path.r + margin * 0.55) return false;
  }
  return (
    margin < 2.5 ||
    (!occupied(site, x + 2, y) &&
      !occupied(site, x - 2, y) &&
      !occupied(site, x, y + 2) &&
      !occupied(site, x, y - 2))
  );
}
