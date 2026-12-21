import { z } from "zod";
import { isPoint } from "../../data";
import type { Point } from "./types";
export const distance = (a: Point, b: Point) =>
  Math.hypot(a.x - b.x, a.y - b.y);
export const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
export function grid(x: number, y: number, scale = 64) {
  return Math.floor(x / scale) * 16384 + Math.floor(y / scale);
}
export type Edge = {
  id: number;
  kind: number;
  zone: number;
  width: number;
  airport: number;
  next: number[];
  line: number[][];
  ends: number[];
  length: number;
  headings?: number[];
  mergeSetback?: number;
};
export function segment(edge: Edge, s: number) {
  const { line, ends } = edge;
  let i = 1;
  let hi = line.length - 1;
  while (i < hi) {
    const mid = (i + hi) >>> 1;
    if (s > ends[mid]) i = mid + 1;
    else hi = mid;
  }
  return i;
}
export function at(edge: Edge, s: number, steering = false) {
  const { line, ends } = edge,
    i = segment(edge, s);
  const [x, y] = line[i - 1],
    dx = line[i][0] - x,
    dy = line[i][1] - y;
  const f = Math.max(
    0,
    Math.min(1, (s - ends[i - 1]) / Math.max(0.0001, ends[i] - ends[i - 1])),
  );
  const headings = steering && edge.headings;
  const yaw = headings
    ? headings[i - 1] + f * (headings[i] - headings[i - 1])
    : Math.atan2(-dx, dy);
  return { x: x + dx * f, y: y + dy * f, yaw };
}
export function connect(a: Edge, b: Edge): Edge {
  const start = at(a, a.length),
    end = at(b, 0),
    len = distance(start, end);
  const line = [[start.x, start.y]],
    ends = [0];
  const h = len * 0.38;
  const count = len < 0.15 ? 1 : 8;
  const headings = a.kind === 0 && count > 1 ? [start.yaw] : undefined;
  for (let i = 1; i <= count; i++) {
    const t = i / count,
      u = 1 - t;
    const q = t * t * (3 - 2 * t),
      m = 3 * u * u * t * h,
      n = 3 * u * t * t * h;
    const x =
      start.x +
      (end.x - start.x) * q -
      m * Math.sin(start.yaw) +
      n * Math.sin(end.yaw);
    const y =
      start.y +
      (end.y - start.y) * q +
      m * Math.cos(start.yaw) -
      n * Math.cos(end.yaw);
    ends.push(ends[i - 1] + Math.hypot(x - line[i - 1][0], y - line[i - 1][1]));
    line.push([x, y]);
    if (headings) {
      // The path keeps its sampled centreline for conflict checks. Use its
      // continuous Bézier derivative for steering, unwrapped across ±π.
      const chord = 2 * u * t;
      const inWeight = h * u * (u - 2 * t),
        outWeight = h * t * (t - 2 * u);
      const yaw = Math.atan2(
        inWeight * Math.sin(start.yaw) +
          outWeight * Math.sin(end.yaw) -
          chord * (end.x - start.x),
        inWeight * Math.cos(start.yaw) +
          outWeight * Math.cos(end.yaw) +
          chord * (end.y - start.y),
      );
      const last = headings[i - 1];
      headings.push(last + angle(yaw - last));
    }
  }
  return {
    id: -1,
    kind: a.kind,
    zone: b.zone,
    width: Math.min(a.width, b.width),
    airport: b.airport,
    line,
    ends,
    headings,
    length: ends[count],
    next: [b.id],
  };
}
function* compile(input: unknown, center?: Point) {
  const cx = center?.x ?? 0,
    cy = center?.y ?? 0,
    radius = center ? 1360 : 2100;
  const path = z.custom<number[][]>((value) => {
    if (!Array.isArray(value) || value.length < 2) return false;
    for (const p of value)
      if (
        !isPoint(p) ||
        Math.abs(p[0] - cx) > radius ||
        Math.abs(p[1] - cy) > radius
      )
        return false;
    return true;
  });
  const fields = [
    z.int().min(0).max(3),
    z.int().min(0).max(6),
    z.number().positive(),
    path,
    z.array(z.int().nonnegative()),
  ] as const;
  const row = z.tuple(fields),
    extra = z.tuple([...fields, z.int()]);

  const bins = new Map<number, number[]>();
  if (!Array.isArray(input) || !input.length) throw Error("No street network");
  const edges: Edge[] = [];
  for (let id = 0; id < input.length; id++) {
    if (id % 1400 === 1399) yield;
    const raw: unknown = input[id];
    const [kind, zone, width, points, next, airport] =
      Array.isArray(raw) && raw.length === 6
        ? extra.parse(raw)
        : row.parse(raw);
    // The exporter places opposite pedestrian paths next to each other.
    // Share only identical points, leaving each direction's distances intact.
    let line = points;
    const reverse = edges[id - 1]?.line;
    if (kind && reverse?.length === line.length) {
      const matched = points.every(([x, y], i) => {
        const p = reverse[points.length - i - 1];
        return Object.is(x, p[0]) && Object.is(y, p[1]);
      });
      if (matched) line = reverse.slice().reverse();
    }
    const ends = new Array<number>(line.length);
    ends[0] = 0;
    for (let i = 1; i < line.length; i++) {
      const [ax, ay] = line[i - 1],
        [x, y] = line[i];
      const len = Math.hypot(x - ax, y - ay);
      ends[i] = ends[i - 1] + len;
      const count = Math.ceil(len / 32);
      for (let k = 0; k <= count; k++) {
        const f = k / Math.max(1, count),
          key = grid(ax + f * (x - ax), ay + f * (y - ay));
        const bucket = bins.get(key);
        if (!bucket) bins.set(key, [id]);
        else if (bucket[bucket.length - 1] !== id) bucket.push(id);
      }
    }
    const length = ends[ends.length - 1];
    if (length < 0.01) throw Error("Zero-length route");
    edges.push({
      id,
      kind,
      zone,
      width,
      line,
      next,
      ends,
      length,
      airport: airport ?? 0,
    });
  }
  for (const e of edges)
    for (const n of e.next) {
      if (!edges[n] || Boolean(e.kind) !== Boolean(edges[n].kind))
        throw Error("Invalid lane link");
    }
  function nearby(center: Point, radius: number) {
    const ids = new Set<number>(),
      r = Math.ceil(radius / 64) + 1;
    const key = grid(center.x, center.y);
    for (let i = -r; i <= r; i++)
      for (let j = -r; j <= r; j++) {
        const bucket = bins.get(key + i * 16384 + j);
        if (bucket) for (const id of bucket) ids.add(id);
      }
    return ids;
  }
  // Use mapped road length per buffered cell to thin incidental foot
  // traffic on rural verges. Keep arterial traffic and POI demand intact.
  let metres = 0;
  if (center)
    for (const edge of edges) if (edge.kind === 0) metres += edge.length;
  const settlement = center ? Math.max(0.22, Math.min(1, metres / 60000)) : 1;
  return { edges, nearby, remaining: continuation(edges), settlement };
}
export type Network = ReturnType<typeof network>;

// Prefer edges with an onward route of the right width. Propagating remaining
// metres backwards penalises dead ends without forbidding short local trips.
export function continuation(edges: Edge[]) {
  const scores = [4, 5.6, 7, 8].map((width) => {
    let current = new Float32Array(edges.length);
    const lanes = edges.filter((e) => e.kind === 0 && e.width >= width);
    const onward = lanes.map((e) => {
      current[e.id] = e.length;
      if (width < 8) return e.next;
      const yaw = at(e, e.length).yaw;
      return e.next.filter(
        (id) => Math.abs(angle(at(edges[id], 0).yaw - yaw)) <= 0.67,
      );
    });
    let next = new Float32Array(edges.length);
    for (let pass = 0; pass < 10; pass++) {
      next.set(current);
      for (let i = 0; i < lanes.length; i++) {
        const e = lanes[i];
        for (const j of onward[i])
          next[e.id] = Math.min(
            750,
            Math.max(next[e.id], e.length + current[j]),
          );
      }
      [current, next] = [next, current];
    }
    return current;
  });
  return (width: number, id: number) =>
    scores[width >= 8 ? 3 : width >= 7 ? 2 : width >= 5.6 ? 1 : 0][id];
}

export function network(input: unknown) {
  const rows = compile(input);
  for (;;) {
    const part = rows.next();
    if (part.done) return part.value;
  }
}
export async function prepareNetwork(
  input: unknown,
  signal: AbortSignal,
  center?: Point,
) {
  const rows = compile(input, center);
  let start = performance.now();
  for (;;) {
    if (signal.aborted) throw signal.reason;
    const part = rows.next();
    if (part.done) return part.value;
    if (performance.now() - start > 6) {
      await new Promise((resolve) => setTimeout(resolve, 0));
      start = performance.now();
    }
  }
}
