import { destinationOn, visitingTime } from "./destinations";
import { followTrip, type Trip } from "./trip";
import { followPass, type Pass } from "./passing";
import { animalPosition, steerAnimal } from "./animal-motion";
import { canFollow, isAnimal, landing, livestockTurn } from "./animals";
import { minLane, throughExit, turnEnvelope } from "./junctions";
import type { Actor, Point } from "./types";
import {
  angle,
  at,
  connect,
  distance,
  type Edge,
  type Network,
} from "./network";
import { destination, hash, random, type Plan } from "./schedule";

export type Rider = Actor & {
  trip?: Trip;
  offDuty?: boolean;
  visit?: import("./outings").Visit;
  considered?: Edge;
  period?: number;
  resume?: number;
  walkMate?: number;
  recent?: number[];
  edge: Edge;
  s: number;
  motor: boolean;
  yieldingTo?: number;
  width: number;
  length: number;
  goal: number;
  cruise: number;
  desired: number;
  pickup: number;
  pullout: number;
  pause: number;
  life: number;
  waiting: number;
  committed: boolean;
  redGap?: number;
  envelope: number;
  pass?: Pass;
  escapeUntil: number;
  escapeSide: number;
  exit: boolean;
  lane: number;
  last: number;
  stops: number;
  link?: Edge;
  target?: Edge;
  lateral: number;
  previousTravel: number;
  oldX: number;
  oldY: number;
  oldYaw: number;
  member: number;
  abreast: boolean;
};

// Short collections are inferred on long, clear stretches. Only use the
// lateral space that was checked against parked cars and walls in life.py.
export function collection(a: Rider, plan?: Plan) {
  a.pickup = Infinity;
  a.pullout = 0;
  if (
    !a.motor &&
    (a.kind === "newspaper" || a.kind === "milk") &&
    a.edge.kind === 1 &&
    a.edge.zone === 0
  ) {
    const spacing = a.kind === "milk" ? 18 : 11;
    const stop =
      a.s + spacing * (0.65 + 0.7 * random(a.seed + a.stops + Math.floor(a.s)));
    if (stop < a.edge.length - 2) a.pickup = stop;
    return;
  }
  if (!a.motor || a.edge.length < 38 || a.edge.width < 5.6) return;
  const { zone, length } = a.edge;
  const commercial = zone === 1 || zone === 6 || zone === 2;
  const courier =
    a.kind === "courier" ||
    a.kind === "cargo" ||
    a.kind === "carrier" ||
    a.kind === "minitruck" ||
    a.kind === "van";
  const hire =
    a.kind === "auto" ||
    a.kind === "eauto" ||
    a.kind === "taxi" ||
    a.kind === "cab";
  const parking =
    plan &&
    !plan.rush &&
    (zone === 0 || commercial) &&
    a.edge.width >= 7 &&
    a.width < 1 &&
    ["bike", "scooter", "commuter", "electric", "retro"].includes(a.kind);
  if (!courier && !hire && !parking) return;
  const seed = a.seed + 709 * a.stops;
  if (
    random(seed + 313) >
    (parking ? 0.14 : commercial ? 0.58 : courier ? 0.29 : 0.12)
  )
    return;
  const stop = length * (0.43 + 0.28 * random(seed - 7));
  if (stop < a.s + 11 || stop > length - 10) return;
  a.pickup = stop;
  a.pullout = Math.max(
    0,
    (a.edge.width >= 8 ? 1.4 : a.edge.width >= 7 ? 1.04 : 0.92) -
      a.width * 0.5 -
      0.09,
  );
}
export function collect(a: Rider, plan: Plan, network: Network) {
  if (!Number.isFinite(a.pickup)) {
    a.lateral *= 0.96;
    return;
  }
  const d = a.pickup - a.s;
  if (!a.motor) {
    if (plan.phase !== 1) {
      a.pickup = Infinity;
      return;
    }
    if (d < 0.08) {
      a.pause =
        (a.kind === "milk" ? 3.8 : 1.1) + random(a.seed + Math.floor(a.s));
      a.speed = a.desired = 0;
      collection(a);
    }
    return;
  }
  if (d < 10) {
    const t = Math.max(0, Math.min(1, (10 - d) / 8));
    a.lateral = -a.pullout * t * t * (3 - 2 * t);
  }
  if (d < 0.08) {
    a.speed = a.desired = 0;
    a.waiting = 0;
    a.pause =
      a.width < 1 && a.kind !== "courier"
        ? 12 + random(a.seed + a.stops) * 13
        : 2.2 + random(a.seed + a.stops) * 4;
    a.pickup = Infinity;
    if (a.kind === "courier") {
      const previous = a.goal;
      a.goal = destination(plan, a.kind, a.edge.zone, a.seed + a.stops);
      if (!a.committed && previous !== a.goal) choose(a, network, plan);
    }
  }
}
export function choose(a: Rider, network: Network, plan: Plan) {
  if (a.trip && followTrip(a)) return;
  const { edge: e } = a;
  const end = at(e, e.length);
  let best = -Infinity;
  a.target = undefined;
  for (const id of e.next) {
    const b = network.edges[id];
    if (a.motor) {
      if (!network.remaining(minLane(a.width, a.length), id)) continue;
      if (a.kind === "airport" && !b.airport) continue;
    }
    // An incomplete far verge would strand a walker in the road.
    if (b.kind === 2 && !b.next.length) continue;
    if (isAnimal(a.kind) && !canFollow(a.kind, b, a.width)) continue;
    if (b.kind === 3 && !plan.shops && e.kind !== 3) continue;
    const start = at(b, 0);
    const turn = Math.abs(angle(start.yaw - end.yaw));
    if (a.motor && (turn > 2.65 || (a.length > 5 && turn > 0.67))) continue;
    if (
      (a.kind === "cow" || a.kind === "goat") &&
      (!livestockTurn(a.kind, e, b) ||
        (b.kind === 2 && !landing(a.kind, b, a.width, network.edges)))
    )
      continue;
    const shop =
      b.kind === 3 && (a.kind === "shopper" || a.goal === 1 || a.goal === 6);
    const stop =
      !a.motor &&
      !isAnimal(a.kind) &&
      a.kind !== "runner" &&
      b.kind === 1 &&
      (a.kind === "office" || a.kind === "student" || a.goal === 2)
        ? destinationOn(b)
        : undefined;
    const score =
      (stop && stop.purpose !== "photo" && visitingTime(plan, stop.purpose)
        ? plan.rush
          ? 1.25
          : 0.58
        : 0) -
      (a.recent?.includes(id) ? 1.4 : 0) +
      random(a.lane + id * 31 + a.stops * 713) +
      (a.motor
        ? Math.min(2.6, network.remaining(minLane(a.width, a.length), id) / 94)
        : 0) +
      (a.goal === b.zone ? 0.57 : 0) +
      (shop ? 1.2 : 0) +
      (b.kind === 2 ? 0.09 : 0) -
      (id === a.last ? 2 : 0) -
      turn * (a.motor ? 0.24 : 0.1) -
      (b.next.length === 0 ? (e.kind === 2 && b.length < 2 ? 4 : 2) : 0) +
      (a.motor && b.next.length > 1 ? 0.33 : 0);
    if (score > best) {
      a.target = b;
      best = score;
    }
  }
  a.link = a.target ? connect(e, a.target) : undefined;
  a.envelope = a.motor && a.link ? turnEnvelope(a, a.link) : a.width * 0.5;
}
export function position(a: Rider, s: number) {
  const p = at(a.edge, s);
  if (a.lateral) {
    p.x += Math.cos(p.yaw) * a.lateral;
    p.y += Math.sin(p.yaw) * a.lateral;
  }
  return p;
}
function advanceEdge(a: Rider, network: Network, plan: Plan) {
  if (a.target?.kind === 3 && !plan.shops && a.edge.kind === 1)
    choose(a, network, plan);
  const { edge, link, target } = a;
  a.escapeUntil = 0;
  if (!target || !link) {
    const back = [network.edges[edge.id - 1], network.edges[edge.id + 1]].find(
      (b) =>
        b &&
        b.kind === edge.kind &&
        distance(at(edge, 0), at(b, b.length)) < 0.04 &&
        distance(at(edge, edge.length), at(b, 0)) < 0.04,
    );
    if (
      !a.motor &&
      back &&
      back.kind === edge.kind &&
      distance(at(edge, edge.length), at(back, 0)) < 0.04
    ) {
      turnBack(a, back, 0);
      a.last = edge.id;
      a.stops++;
      a.pause = 1 + random(a.seed + a.stops) * 2;
      choose(a, network, plan);
      return;
    }
    a.exit = true;
    a.pause = 1.8 + 4 * random(a.seed + a.stops);
    return;
  }
  a.s = 0;
  if (edge.id >= 0) {
    a.last = edge.id;
    if (link.length > 0.02) {
      a.edge = link;
      return;
    }
  }
  if (!a.motor && !isAnimal(a.kind)) {
    const recent = (a.recent ??= []);
    recent.push(a.edge.id < 0 ? a.last : a.edge.id);
    if (recent.length > 5) recent.shift();
  }
  a.edge = target;
  a.committed = a.committed && throughExit(target, a.length) !== undefined;
  a.stops++;
  if (a.kind === "delivery" && edge.kind === 3 && target.kind === 3)
    a.goal = destination(plan, a.kind, edge.zone, a.seed + a.stops);
  choose(a, network, plan);
  if (!a.trip) collection(a, plan);
  if (a.motor || edge.kind === 2 || a.edge.kind === 2 || a.pass) return;
  if (edge.kind === 3 && target.kind === 3) {
    a.pause = 3 + 9 * random(a.lane + a.stops);
  } else if (
    random(a.lane + 12 * a.stops) < (a.goal === target.zone ? 0.28 : 0.06)
  ) {
    a.pause = 0.7 + random(a.lane + 53 * a.stops) * 3;
  }
}
const sidesteps = [0.04, -0.04, 0.075, -0.075];

export function move(
  a: Rider,
  step: number,
  network: Network,
  plan: Plan,
  allowed: (p: Point, yaw: number, rider: Rider) => boolean,
) {
  if (a.pass) {
    if (!followPass(a, a.pass, step, allowed)) return false;
    if (a.s >= a.edge.length) {
      const remainder = a.s - a.edge.length;
      advanceEdge(a, network, plan);
      a.s = remainder;
    }
    return true;
  }
  const steering = isAnimal(a.kind) ? steerAnimal(a, step, allowed) : undefined;
  if (typeof steering === "boolean") return steering;
  if (steering) step = steering.step;
  let s = Math.min(a.edge.length, a.s + step);
  const p = steering
    ? animalPosition(a, s, step, steering.yaw)
    : position(a, s);
  if (!a.motor && !steering) {
    const d = distance(p, a),
      f = Math.min(
        1,
        Math.max(0.115, Math.hypot(step, 0.06)) / Math.max(d, 0.0001),
      );
    p.x = a.x + (p.x - a.x) * f;
    p.y = a.y + (p.y - a.y) * f;
  }
  const heading =
    steering?.yaw ??
    a.yaw + Math.max(-0.16, Math.min(0.16, angle(p.yaw - a.yaw)));
  if (!allowed(p, heading, a)) {
    if (a.motor || a.escapeUntil <= a.s) return false;
    // Probe small, collision-checked steps on one side of the original
    // path. Keep the chosen side until clear to avoid lateral oscillation.
    const u = Math.cos(p.yaw),
      v = Math.sin(p.yaw);
    const margin = Math.max(0.09, (a.edge.width - a.width) * 0.5);
    let free = false;
    const along = Math.min(step, 0.035);
    const centre = at(a.edge, a.s + along);
    const offset = (a.x - centre.x) * u + (a.y - centre.y) * v;
    for (const shift of sidesteps) {
      if (a.escapeSide && a.escapeSide * shift < 0) continue;
      const lateral = offset + shift;
      if (Math.abs(lateral) > margin) continue;
      p.x = a.x + shift * u - along * v;
      p.y = a.y + shift * v + along * u;
      if (
        steering &&
        (p.y - a.y) * Math.cos(heading) < (p.x - a.x) * Math.sin(heading)
      )
        continue;
      if (distance(p, centre) > margin + 0.05 || !allowed(p, heading, a))
        continue;
      free = true;
      a.escapeSide = Math.sign(shift);
      a.lateral = lateral;
      s = a.s + along;
      break;
    }
    if (!free) return false;
  }
  a.travel += distance(a, p);
  a.s = s;
  a.x = p.x;
  a.y = p.y;
  a.yaw = angle(heading);
  if (a.s >= a.edge.length - 0.0001) advanceEdge(a, network, plan);
  return true;
}
export function nextBend(a: Rider) {
  const e = a.edge;
  const left = e.length - a.s;
  const target = a.target;
  const ahead =
    left < 12 && target ? at(target, 0) : at(e, a.s + Math.min(12, left));
  return angle(ahead.yaw - a.yaw);
}
export function reconsider(a: Rider, network: Network, plan: Plan) {
  if (a.trip || a.edge.id < 0 || a.committed || a.waiting < 2.5) return;
  if (!a.motor) {
    a.pass = undefined;
    const reverse = [
      network.edges[a.edge.id - 1],
      network.edges[a.edge.id + 1],
    ].find(
      (b) =>
        b &&
        b.kind === a.edge.kind &&
        distance(at(a.edge, 0), at(b, b.length)) < 0.04 &&
        distance(at(a.edge, a.edge.length), at(b, 0)) < 0.04,
    );
    if (reverse) {
      if (a.s < 0.35 && !reverse.next.length) turnBack(a, a.edge, a.s);
      else turnBack(a, reverse, Math.max(0, reverse.length - a.s));
    }
  }
  a.lane = hash(a.lane);
  choose(a, network, plan);
  if (!a.motor) a.waiting = 0;
}

// Keep the same physical shoulder for the first metre of a retreat.
// A walker still facing the old direction must not snap across the path.
function turnBack(a: Rider, edge: Edge, s: number) {
  a.edge = edge;
  const p = at(edge, s);
  const u = Math.cos(p.yaw),
    v = Math.sin(p.yaw);
  const cap = Math.max(0.09, (edge.width - a.width) / 2);
  a.s = Math.max(
    0,
    Math.min(edge.length, s + (a.y - p.y) * u - (a.x - p.x) * v),
  );
  a.lateral = Math.max(-cap, Math.min(cap, (a.x - p.x) * u + (a.y - p.y) * v));
  a.escapeUntil = a.s + 1;
  a.escapeSide = 0;
}
