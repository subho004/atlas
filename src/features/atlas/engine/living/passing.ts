import { isAnimal } from "./animals";
import { angle, at, distance } from "./network";
import type { Rider } from "./routing";
import { random } from "./schedule";
import { footOffset, overlaps, playerBox } from "./spacing";
import type { Frame, Point } from "./types";

const mergeLength = 1.29;
const gaps = [0.86, 0.72];
const mergeStarts = [0.66, 1.65];

type Sample = Point & { along: number; lateral: number; arc: number };
export type Pass = {
  path: Sample[];
  apex: Point;
  releaseAt: number;
  index: number;
  progress: number;
  along: number;
};

// Stay attached to the route through nearly continuous footway joins.
// A crossing, shop threshold or sharp corner needs a new routing decision.
function station(a: Rider, forward: number) {
  const remaining = a.edge.length - a.s;
  if (forward <= remaining) return at(a.edge, a.s + forward);
  if (
    !a.target ||
    a.target.kind !== 1 ||
    !a.link ||
    a.link.length > 0.02 ||
    forward - remaining >= a.target.length
  )
    return;
  return at(a.target, forward - remaining);
}

function ramp(t: number) {
  const u = Math.max(0, Math.min(1, t));
  return u * u * (3 - 2 * u);
}

type Curve = {
  yaw: number;
  u: number;
  v: number;
  ahead: number;
  shift: number;
  mergeAt: number;
};

// Ease sideways before reaching the player's near shoulder, hold that
// offset, then blend into the actual path (which may have bent slightly).
function sample(a: Rider, curve: Curve, along: number, view: Frame) {
  const { u, v, yaw, ahead, shift, mergeAt } = curve;
  const margin = view.footBlocked ? 0.4 : 0;
  const centre = station(a, along);
  if (!centre || Math.abs(angle(centre.yaw - yaw)) > 0.52) return;
  const leave = Math.sin(
    Math.min(1, along / Math.max(0.12, ahead - 0.44)) * Math.PI * 0.5,
  );
  const rejoin = ramp((along - mergeAt) / mergeLength);
  const edge = along > a.edge.length - a.s && a.target ? a.target : a.edge;
  const lane = footOffset(a, edge);
  const x0 = a.x - along * v + u * shift * leave;
  const y0 = a.y + along * u + v * shift * leave;
  const x = x0 + (centre.x + Math.cos(centre.yaw) * lane - x0) * rejoin;
  const y = y0 + (centre.y + Math.sin(centre.yaw) * lane - y0) * rejoin;
  const lateral =
    (x - centre.x) * Math.cos(centre.yaw) +
    (y - centre.y) * Math.sin(centre.yaw);
  if (
    Math.abs(lateral) > Math.min(1.18, edge.width * 0.5 + margin) ||
    view.footBlocked?.(x, y, 0.33)
  )
    return;
  return { x, y, lateral, along };
}

function planSide(
  a: Rider,
  view: Frame,
  near: Rider[],
  ahead: number,
  offset: number,
  yaw: number,
  tail: number,
) {
  const u = Math.cos(yaw),
    v = Math.sin(yaw);
  const player = playerBox(view);
  const apex = { x: view.x + offset * u, y: view.y + offset * v };
  for (const other of near)
    if (
      other.pass &&
      other.pass.along < other.pass.releaseAt &&
      distance(other.pass.apex, apex) < 0.55
    )
      return;
  const shift = (apex.x - a.x) * u + (apex.y - a.y) * v;
  const path: Sample[] = [
    { x: a.x, y: a.y, along: 0, lateral: a.lateral, arc: 0 },
  ];
  const curve = { yaw, u, v, ahead, shift, mergeAt: ahead + tail };
  const end = curve.mergeAt + mergeLength;
  const steps = Math.ceil(end / 0.105);
  for (let i = 1; i <= steps; i++) {
    const point = sample(a, curve, (end * i) / steps, view);
    if (!point) return;
    const { x, y } = point;
    const prev = path[i - 1];
    const footprint = {
      x,
      y,
      yaw: Math.atan2(prev.x - x, y - prev.y),
      width: a.width,
      length: a.length,
    };
    if (overlaps(footprint, player)) return;
    for (const other of near) if (overlaps(footprint, other)) return;
    path.push({ ...point, arc: prev.arc + distance(prev, point) });
  }
  return {
    path,
    apex,
    releaseAt: ahead + 0.9,
    index: 1,
    progress: 0,
    along: 0,
  };
}

function probeDue(a: Rider, waiting = a.waiting) {
  // 12–23 ticks of patience, then retry every 350 ms at 20 Hz.
  const firstTick = 12 + Math.floor(12 * random(a.seed + 813));
  const ticks = Math.round(waiting * 20) - firstTick;
  return ticks >= 0 && ticks % 7 === 0;
}

// Wait for an occupied shoulder, including one more probe after it clears.
// A blocked pair must still have a bounded way out.
export function queued(a: Rider, player: Point, near: Rider[], dt: number) {
  return (
    a.edge.kind === 1 &&
    !a.pass &&
    a.waiting < 8 &&
    !isAnimal(a.kind) &&
    distance(a, player) < 1.6 &&
    (!probeDue(a, a.waiting - dt) ||
      near.some((b) => b.pass && distance(a, b) < 4))
  );
}

// Probe at seeded intervals only for a walker actually waiting on the player.
// Keep one side for the full manoeuvre even if the camera or player turns.
export function tryPass(a: Rider, view: Frame, near: Rider[]) {
  if (
    !view.walk ||
    a.motor ||
    a.pass ||
    a.waiting < 0.6 ||
    a.edge.kind !== 1 ||
    a.edge.id < 0 ||
    a.escapeUntil > a.s ||
    isAnimal(a.kind)
  )
    return;
  const dx = view.x - a.x,
    dy = view.y - a.y;
  if (dx * dx + dy * dy > 2.6 || !probeDue(a)) return;
  const yaw = at(a.edge, a.s).yaw;
  const u = Math.cos(yaw),
    v = Math.sin(yaw);
  const ahead = dy * u - dx * v,
    across = dx * u + dy * v;
  if (ahead <= 0 || ahead > 1.4 || Math.abs(across) > 0.65) return;
  const side = across > 0.04 ? -1 : 1;
  // Give the opposing queue room before merging back into the walk lane.
  for (const tail of mergeStarts)
    for (const gap of gaps) {
      a.pass =
        planSide(a, view, near, ahead, side * gap, yaw, tail) ??
        planSide(a, view, near, ahead, -side * gap, yaw, tail);
      if (a.pass) return;
    }
}

// Advance by actual arc length, including lateral movement. Keep graph
// progress separate so feet, collision and routing agree at each tick.
function passStep(pass: Pass, step: number) {
  const { path } = pass;
  let index = pass.index;
  const progress = pass.progress + step;
  while (index + 1 < path.length && progress > path[index].arc) index++;
  const a = path[index - 1],
    b = path[index];
  const t = Math.min(1, (progress - a.arc) / Math.max(0.00001, b.arc - a.arc));
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    yaw: Math.atan2(a.x - b.x, b.y - a.y),
    along: a.along + (b.along - a.along) * t,
    lateral: a.lateral + (b.lateral - a.lateral) * t,
    progress,
    index,
    done: progress >= path[path.length - 1].arc,
  };
}

export function followPass(
  a: Rider,
  pass: Pass,
  step: number,
  allowed: (p: Point, yaw: number, rider: Rider) => boolean,
) {
  const next = passStep(pass, step);
  const yaw = angle(
    a.yaw + Math.max(-0.16, Math.min(0.16, angle(next.yaw - a.yaw))),
  );
  if (!allowed(next, yaw, a)) return false;
  a.travel += distance(a, next);
  a.x = next.x;
  a.y = next.y;
  a.yaw = yaw;
  a.lateral = next.lateral;
  a.s += next.along - pass.along;
  pass.along = next.along;
  pass.progress = next.progress;
  pass.index = next.index;
  if (next.done) a.pass = undefined;
  return true;
}
