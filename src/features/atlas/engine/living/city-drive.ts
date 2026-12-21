import { passingRoom } from "./stop-clearance";
import { fleetStyle } from "./fleet-style";
import { at, distance, type Edge } from "./network";
import type { Rider } from "./routing";
import type { Trip } from "./trip";
import type { Point } from "./types";

type Lane = Point & { width?: number };
function road(line: number[][], ends: number[], width: number): Edge {
  return {
    id: 0,
    kind: 0,
    zone: 0,
    width,
    airport: 0,
    next: [],
    line,
    ends,
    length: ends[ends.length - 1],
  };
}

export function hire({ x, y, heading }: Point & { heading: number }): Rider {
  const yaw = (-heading * Math.PI) / 180;
  const seed = Math.abs(Math.round(x * 211 + y * 31));
  const { width, length } = fleetStyle("auto", seed);
  return {
    id: -1,
    kind: "auto",
    seed,
    group: 0,
    x,
    y,
    z: 0,
    yaw,
    oldX: x,
    oldY: y,
    oldYaw: yaw,
    edge: road(
      [
        [x, y],
        [x - Math.sin(yaw), y + Math.cos(yaw)],
      ],
      [0, 1],
      6,
    ),
    width,
    length,
    envelope: width / 2,
    s: 0,
    motor: true,
    goal: 0,
    cruise: 9,
    desired: 0,
    pickup: Infinity,
    pullout: 0,
    speed: 0,
    travel: 0,
    previousTravel: 0,
    pitch: 0,
    braking: true,
    member: 0,
    abreast: false,
    turn: 0,
    waiting: 0,
    committed: false,
    escapeUntil: 0,
    escapeSide: 0,
    lateral: 0,
    exit: false,
    life: 0,
    pause: 0,
    last: -1,
    stops: 0,
    lane: 0,
  };
}

export function itinerary(a: Rider, points: Lane[], end: Point) {
  if (!points.length || distance(a, points[0]) > 6) return;
  const path: Lane[] = [{ x: a.x, y: a.y, width: points[0].width }],
    ends = [0];
  let total = 0;
  for (const p of points) {
    const d = distance(path[path.length - 1], p);
    if (d < 0.03) continue;
    total += d;
    path.push(p);
    ends.push(total);
  }
  if (total < 2) return;
  const last = path[path.length - 1];
  const line = path.map((p) => [p.x, p.y]);
  const edge = road(line, ends, points[0].width ?? 6);
  // The lane continues just beyond the stop so normal edge exhaustion
  // cannot recycle an occupied vehicle when it reaches the kerb.
  const prev = path[path.length - 2],
    scale = 1 / distance(last, prev);
  line.push([
    last.x + (last.x - prev.x) * scale,
    last.y + (last.y - prev.y) * scale,
  ]);
  edge.length += 1;
  ends.push(edge.length);
  const trip: Trip = {
    path,
    remaining: total,
    total,
    arrived: false,
    gap: distance(last, end),
    end: edge,
    stop: total,
    turns: new Map(),
  };
  Object.assign(a, {
    edge,
    trip,
    id: -1,
    link: undefined,
    target: undefined,
    committed: false,
    pickup: Infinity,
    lateral: 0,
    s: 0,
    waiting: 0,
    pause: 0,
    cruise: 9,
    exit: false,
  });
  return trip;
}

// Offset from the original directed lane only while passing opposing traffic.
// Evaluate the next small steering step against both the kerb and obstacles.
export function giveWay(
  a: Rider,
  near: Rider[],
  room: (p: Point) => boolean,
  dt: number,
) {
  if (!a.trip || a.trip.arrived) return;
  const axis = at(a.edge, a.s);
  const u = Math.cos(axis.yaw),
    v = Math.sin(axis.yaw);
  let need = 0;
  for (const b of near) {
    if (!b.motor || b.exit) continue;
    const delta = b.yaw - axis.yaw;
    if (Math.cos(delta) > -0.75) continue;
    const x = b.x - axis.x,
      y = b.y - axis.y;
    const ahead = y * u - x * v;
    if (ahead < -(a.length + b.length) / 2 - 0.6 || ahead > 11) continue;
    const side = x * u + y * v;
    if (side < -0.2) continue;
    const width =
      (a.width +
        b.width * Math.abs(Math.cos(delta)) +
        b.length * Math.abs(Math.sin(delta))) /
      2;
    need = Math.max(need, width + 0.26 - side);
  }
  const offset = Math.min(passingRoom, need);
  const change = Math.min(0.68 * dt, Math.max(-0.86 * dt, -offset - a.lateral));
  if (!change) return;
  const shift = a.lateral + change;
  const p = { x: axis.x + u * shift, y: axis.y + v * shift };
  if (
    Math.abs(shift) > Math.abs(a.lateral) &&
    (!room(p) || !room({ x: p.x - v, y: p.y + u }))
  )
    return;
  a.lateral = shift;
}
