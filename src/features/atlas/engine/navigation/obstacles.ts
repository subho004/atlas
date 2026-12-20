import type { Shop } from "../shopfronts";
import { cellSize } from "../../coverage";
import { landing, nearest } from "./landing";
import { envelope, type Deck } from "./viaduct";
import { waterLevel } from "../hydrology";
import { ground } from "../terrain";
export type District = {
  regionalWater?: boolean;
  inside?: (x: number, y: number) => boolean;
  shops?: readonly Shop[];
  fixtures?: [number, number, number, number, number, number][];
  trunks: number[][];
  poles?: number[][];
  deck?: Deck;
  buildings: { ring: number[][]; height: number }[];
  roads: { line: number[][]; width?: number }[];
  water: number[][][];
  ground: number[][];
};
type Polygon = {
  ring: number[][];
  top: number;
  overhead?: boolean;
  water?: number;
  lake?: boolean;
};
type Box = [
  x: number,
  y: number,
  dx: number,
  dy: number,
  width: number,
  depth: number,
  top: number,
];
type Obstacle = Polygon | Box;
export type Point = { x: number; y: number };
const cell = (n: number) => Math.floor(n / 64);
const key = (x: number, y: number) => 2048 * x + y;

// Store small colliders as oriented boxes. Only the active Rapier region
// needs the four corners, while flight and spawn queries use distances.
function polygon([x, y, dx, dy, width, depth, top]: Box): Polygon {
  const scale = depth / width,
    u = dy * scale,
    v = dx * scale;
  return {
    top,
    ring: [
      [x + dx - u, y + dy + v],
      [x - dx - u, y - dy + v],
      [x - dx + u, y - dy - v],
      [x + dx + u, y + dy - v],
    ],
  };
}

function intersects(o: Obstacle, x: number, y: number, radius: number) {
  if (Array.isArray(o)) {
    const [cx, cy, dx, dy, width, depth] = o;
    const u = x - cx,
      v = y - cy;
    const along = Math.abs(u * dx + v * dy) / width - width;
    const across = Math.abs(v * dx - u * dy) / width - depth;
    return (
      (along <= 0 && across <= 0) ||
      Math.max(0, along) ** 2 + Math.max(0, across) ** 2 < radius ** 2
    );
  }
  const { ring } = o;
  let inside = false;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i],
      b = ring[(i + 1) % ring.length];
    if (
      a[1] > y !== b[1] > y &&
      x < a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1])
    )
      inside = !inside;
    if (!radius) continue;
    const p = nearest(x, y, a, b);
    if ((p.x - x) ** 2 + (p.y - y) ** 2 < radius ** 2) return true;
  }
  return inside;
}

export function indexObstacles(data: District) {
  const bins = new Map<number, Obstacle[]>();
  function insert<T>(
    index: Map<number, T[]>,
    obstacle: T,
    minX: number,
    minY: number,
    maxX: number,
    maxY: number,
  ) {
    const east = cell(maxX + 3),
      north = cell(maxY + 3);
    for (let x = cell(minX - 3); x <= east; x++) {
      for (let y = cell(minY - 3); y <= north; y++) {
        const id = key(x, y);
        if (!index.has(id)) index.set(id, []);
        index.get(id)?.push(obstacle);
      }
    }
  }
  function add(obstacle: Polygon) {
    let minX = Infinity,
      minY = Infinity,
      maxX = -Infinity,
      maxY = -Infinity;
    for (const [x, y] of obstacle.ring) {
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
    }
    insert(bins, obstacle, minX, minY, maxX, maxY);
  }
  function box(
    x: number,
    y: number,
    dx: number,
    dy: number,
    depth: number,
    height: number,
  ) {
    const width = Math.hypot(dx, dy),
      scale = depth / width;
    const rx = Math.abs(dx) + Math.abs(dy) * scale;
    const ry = Math.abs(dy) + Math.abs(dx) * scale;
    const top = ground(data.ground, x, y) + height;
    insert(
      bins,
      [x, y, dx, dy, width, depth, top],
      x - rx,
      y - ry,
      x + rx,
      y + ry,
    );
  }
  if (data.deck) envelope(data.deck, add);
  for (const { ring, height } of data.buildings) {
    const high = ring.reduce(
      (z, [x, y]) => Math.max(z, ground(data.ground, x, y)),
      -Infinity,
    );
    // Conservative envelope for the stair hut and tank in mesh_city.building.
    add({ ring, top: high + height + 2.35 + 1.35 });
  }
  for (const points of [data.trunks, data.poles ?? []])
    for (const [x, y] of points) box(x, y, 0.19, 0, 0.19, 10);
  // Keep the eye back from the simulated room plane only at display bays.
  // The existing capsule supplies another 0.37 m, including its skin.
  for (const [x, y, u, v] of data.shops ?? []) {
    const depth = 0.43;
    const scale = depth / Math.hypot(u, v);
    box(x + v * scale, y - u * scale, u, v, depth, 2.2);
  }
  for (const fixture of data.fixtures ?? []) box(...fixture);
  for (const ring of data.water) {
    const twiceArea = ring.reduce((sum, [x, y], i) => {
      const [u, v] = ring[(i + 1) % ring.length];
      return sum + x * v - y * u;
    }, 0);
    add({
      ring,
      top: -Infinity,
      water: data.regionalWater ? 0 : waterLevel(data.ground, ring),
      lake: Math.abs(twiceArea) > 2000,
    });
  }
  function surface(x: number, y: number) {
    let level = -Infinity,
      depth = 0;
    for (const o of bins.get(key(cell(x), cell(y))) ?? []) {
      if (
        Array.isArray(o) ||
        o.water === undefined ||
        (!data.regionalWater && o.water <= level) ||
        !intersects(o, x, y, 0)
      )
        continue;
      level = data.regionalWater ? ground(data.ground, x, y) + 0.14 : o.water;
      depth = 0;
      if (!o.lake) continue;
      let squared = 16;
      for (let i = 0; i < o.ring.length; i++) {
        const a = o.ring[i],
          b = o.ring[(i + 1) % o.ring.length];
        // Regional rings are clipped at grid edges. A cut is not a bank.
        if (
          data.regionalWater &&
          ((a[0] === b[0] && a[0] % cellSize === 0) ||
            (a[1] === b[1] && a[1] % cellSize === 0))
        )
          continue;
        const p = nearest(x, y, a, b);
        squared = Math.min(squared, (x - p.x) ** 2 + (y - p.y) ** 2);
      }
      const t = Math.sqrt(squared) / 4;
      depth = 0.22 + 1.23 * t * t * (3 - 2 * t);
    }
    return { level, depth };
  }
  function nearby(x: number, y: number) {
    const walls = new Set<Polygon>(),
      boxes = new Set<Box>();
    for (let i = cell(x) - 1; i <= cell(x) + 1; i++) {
      for (let j = cell(y) - 1; j <= cell(y) + 1; j++)
        bins.get(key(i, j))?.forEach((o) => {
          if (Array.isArray(o)) boxes.add(o);
          else if (o.water === undefined && !o.overhead) walls.add(o);
        });
    }
    for (const b of boxes) walls.add(polygon(b));
    return walls;
  }
  function clearance(x: number, y: number, radius = 3) {
    let height = -Infinity;
    for (const o of bins.get(key(cell(x), cell(y))) ?? []) {
      const top = Array.isArray(o) ? o[6] : o.top;
      if (top > height && intersects(o, x, y, radius)) height = top;
    }
    return height;
  }
  function obstructed(x: number, y: number, radius: number) {
    for (const o of bins.get(key(cell(x), cell(y))) ?? [])
      if ((Array.isArray(o) || !o.overhead) && intersects(o, x, y, radius))
        return true;
    return false;
  }
  function spawn(x: number, y: number, occupied?: (p: Point) => boolean) {
    return landing(
      x,
      y,
      data.roads,
      (px, py) => obstructed(px, py, 0.6) || !!occupied?.({ x: px, y: py }),
      12,
      data.inside,
    );
  }
  function approach(x: number, y: number) {
    // Reserve a short line of sight from a clear verge to the selected site.
    // A close wall on this side of the street can make the opposite side preferable.
    try {
      return spawn(x, y, (p) => {
        const d = Math.hypot(x - p.x, y - p.y);
        if (d < 4) return true;
        for (let i = 1; i <= Math.min(5, d); i++) {
          if (
            obstructed(
              p.x + ((x - p.x) * i) / d,
              p.y + ((y - p.y) * i) / d,
              0.28,
            )
          )
            return true;
        }
        return false;
      });
    } catch {
      return spawn(x, y);
    }
  }
  // Keep carriageways out of the solid colliders. They only rule out
  // a sidewalk detour, never a normal crossing, landing or flight.
  type Street = { a: number[]; b: number[]; half: number };
  const streets = new Map<number, Street[]>();
  for (const { line, width = 0 } of data.roads) {
    if (width < 3) continue;
    const half = width / 2;
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1],
        b = line[i];
      insert(
        streets,
        { a, b, half },
        Math.min(a[0], b[0]) - half,
        Math.min(a[1], b[1]) - half,
        Math.max(a[0], b[0]) + half,
        Math.max(a[1], b[1]) + half,
      );
    }
  }
  const projection = { x: 0, y: 0 };
  function footBlocked(x: number, y: number, radius: number) {
    if (obstructed(x, y, radius)) return true;
    return onRoad(x, y, radius);
  }
  function onRoad(x: number, y: number, radius: number) {
    for (const { a, b, half } of streets.get(key(cell(x), cell(y))) ?? []) {
      nearest(x, y, a, b, projection);
      if (
        (projection.x - x) ** 2 + (projection.y - y) ** 2 <
        (half + radius) ** 2
      )
        return true;
    }
    return false;
  }
  return {
    nearby,
    clearance,
    spawn,
    approach,
    surface,
    footBlocked,
    onRoad,
    obstructed,
  };
}
