import { clearOfPaint, stopRadius, type StopCheck } from "./stop-clearance";
import { minLane, turnEnvelope } from "./junctions";
import {
  at,
  angle,
  connect,
  distance,
  type Edge,
  type Network,
} from "./network";
import type { Rider } from "./routing";
import type { Point } from "./types";

type Leg = { edge: Edge; start: number; previous?: Leg; link?: Edge };
export type Trip = {
  path: Point[];
  remaining: number;
  total: number;
  arrived: boolean;
  gap: number;
  turns: Map<number, Edge>;
  end: Edge;
  stop: number;
};

// Dijkstra on directed lane IDs. Local spawn reachability deliberately prunes
// dead ends, but a passenger can be dropped on a legal cul-de-sac.
function* routes(net: Network, a: Rider) {
  const root: Leg = { edge: a.edge, start: -a.s };
  const pending = [root],
    best = new Map([[root.edge.id, root]]);
  const width = minLane(a.width, a.length);
  while (pending.length) {
    const leg = pending.pop()!;
    const e = leg.edge;
    if (best.get(e.id) !== leg) continue;
    yield leg;
    const end = at(e, e.length);
    for (const id of e.next) {
      const next = net.edges[id];
      if (next.width < width || next.kind !== 0) continue;
      if (leg === root && (a.committed || e.id < 0) && a.target !== next)
        continue;
      if (e.id >= 0 && Math.abs(angle(end.yaw - at(next, 0).yaw)) > 2.65)
        continue;
      const link = e.id < 0 ? undefined : connect(e, next);
      const start = leg.start + e.length + (link?.length ?? 0);
      if ((best.get(id)?.start ?? Infinity) <= start) continue;
      const child = { edge: next, start, previous: leg, link };
      best.set(id, child);
      let i = pending.length;
      while (i > 0 && pending[i - 1].start < start) i--;
      pending.splice(i, 0, child);
    }
  }
}

function bounds(leg: Leg, a: Rider) {
  const margin = a.length / 2 + 1;
  // Do not choose a point the driver cannot brake for.
  const min = Math.max(margin, Math.max(8, a.speed ** 2 / 4 + 2) - leg.start);
  return { min, max: leg.edge.length - margin };
}

const alternatives = [
  0, -2, 2, -4, 4, -6, 6, -8, 8, -10, 10, -12, 12, -14, 14, -16, 16,
];

function safePosition(
  edge: Edge,
  preferred: number,
  min: number,
  max: number,
  radius: number,
  exit?: StopCheck,
) {
  // Avoid discarding an entire lane if its nearest point is on a zebra.
  for (const delta of alternatives) {
    const s = preferred + delta;
    if (s < min || s > max) continue;
    const { x, y, yaw } = at(edge, s);
    if (clearOfPaint(x, y, radius) && (!exit || exit(x, y, yaw))) return s;
  }
}

export function reachableStops(net: Network, a: Rider, exit?: StopCheck) {
  const radius = stopRadius(a);
  const stops: { x: number; y: number; distance: number }[] = [];
  for (const leg of routes(net, a)) {
    if (leg.start > 400) break;
    if (leg.edge.id < 0) continue;
    const { min, max } = bounds(leg, a);
    if (max < min) continue;
    for (const target of [65, 140, 245, 350]) {
      const preferred = Math.max(min, Math.min(max, target - leg.start));
      const s = safePosition(leg.edge, preferred, min, max, radius, exit);
      if (s === undefined) continue;
      const d = leg.start + s;
      if (d < 26 || d > 400) continue;
      const { x, y } = at(leg.edge, s);
      if (distance({ x, y }, a) < 24) continue;
      stops.push({ x, y, distance: d });
    }
  }
  stops.sort((a, b) => Math.abs(a.distance - 65) - Math.abs(b.distance - 65));
  const distinct: typeof stops = [];
  for (const p of stops) {
    if (distinct.every((q) => distance(p, q) > 38)) distinct.push(p);
    if (distinct.length === 4) break;
  }
  return distinct;
}

export function planTrip(
  net: Network,
  a: Rider,
  goal: Point,
  exit?: StopCheck,
): Trip | undefined {
  if (
    !a.motor ||
    a.exit ||
    !Number.isFinite(goal.x) ||
    !Number.isFinite(goal.y)
  )
    return;
  const initialGap = distance(a, goal),
    radius = stopRadius(a);
  let finish: Leg | undefined,
    stop = 0,
    gap = Infinity,
    score = Infinity;
  for (const leg of routes(net, a)) {
    if (leg.start > score) break;
    const e = leg.edge;
    if (e.id < 0) continue;
    const { min, max } = bounds(leg, a);
    if (max < min) continue;
    for (let i = 1; i < e.line.length; i++) {
      const [x, y] = e.line[i - 1],
        [u, v] = e.line[i];
      const len = e.ends[i] - e.ends[i - 1];
      if (!len) continue;
      const projection =
        ((goal.x - x) * (u - x) + (goal.y - y) * (v - y)) / len;
      const preferred = Math.max(
        min,
        Math.min(max, e.ends[i - 1] + Math.max(0, Math.min(len, projection))),
      );
      if (distance(at(e, preferred), goal) > 106) continue;
      const s = safePosition(e, preferred, min, max, radius, exit);
      if (s === undefined) continue;
      const offset = distance(at(e, s), goal);
      // Prefer nearby kerbs without sending the passenger around a whole
      // block for a marginally shorter walk to the other side of the road.
      const cost = offset * 14 + leg.start + s;
      if (offset < initialGap && offset <= 90 && cost < score) {
        score = cost;
        finish = leg;
        stop = s;
        gap = offset;
      }
    }
  }
  if (!finish) return;
  const total = finish.start + stop;
  const turns = new Map<number, Edge>();
  const path: Point[] = [];
  const legs: Leg[] = [];
  for (let leg: Leg | undefined = finish; leg; leg = leg.previous)
    legs.push(leg);
  for (const leg of legs.reverse()) {
    if (leg.previous) {
      turns.set(leg.previous.edge.id, leg.edge);
      for (const [x, y] of leg.link?.line.slice(1, -1) ?? [])
        path.push({ x, y });
    }
    const from = leg.previous ? 0 : a.s,
      to = leg === finish ? stop : leg.edge.length;
    path.push(at(leg.edge, from));
    leg.edge.ends.forEach((s, i) => {
      if (s > from && s < to) {
        const [x, y] = leg.edge.line[i];
        path.push({ x, y });
      }
    });
    path.push(at(leg.edge, to));
  }
  const trip = {
    path,
    remaining: total,
    total,
    gap,
    arrived: false,
    turns,
    end: finish.edge,
    stop,
  };
  a.trip = trip;
  a.pickup = Infinity;
  a.pause = 0;
  if (a.edge.id >= 0) followTrip(a);
  return trip;
}

export function followTrip(a: Rider) {
  const next = a.trip?.turns.get(a.edge.id);
  if (!next) return false;
  a.target = next;
  a.link = connect(a.edge, next);
  a.envelope = turnEnvelope(a, a.link);
  return true;
}
