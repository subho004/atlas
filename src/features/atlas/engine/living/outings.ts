import { appearance } from "./people-style";
import { isAnimal } from "./animals";
import { destinationOn, visitingTime } from "./destinations";
import { distance, type Edge } from "./network";
import type { Shop } from "../shopfronts";
import { shelterOn } from "./shelter";
import { caughtOut } from "./weather-wear";
import type { Rider } from "./routing";
import { random, type Plan } from "./schedule";
import type { Point } from "./types";

export type Activity =
  | "bus"
  | "metro"
  | "rail"
  | "photo"
  | "auto"
  | "shop"
  | "stretch"
  | "chat"
  | "shelter";
export type Visit = {
  activity: Activity;
  edge: Edge;
  stop: number;
  until: number;
  stay: number;
  focus?: Point;
  partner?: number;
};

function available(a: Rider) {
  return (
    !a.motor &&
    !a.seated &&
    !a.exit &&
    !a.pass &&
    !a.pause &&
    !a.visit &&
    !a.walkMate &&
    !a.waiting &&
    a.life >= (a.resume ?? 0) &&
    a.edge.kind === 1 &&
    a.edge.id >= 0 &&
    a.edge.width >= 1.1 &&
    a.s > 0.55 &&
    a.edge.length - a.s > 2.6 &&
    !isAnimal(a.kind) &&
    !["milk", "newspaper", "child", "delivery"].includes(a.kind)
  );
}

export function intend(
  a: Rider,
  activity: Activity,
  stop: number,
  stay: number,
  focus?: Point,
  partner?: number,
) {
  a.visit = {
    activity,
    edge: a.edge,
    stop,
    stay,
    until: a.life + 16,
    focus,
    partner,
  };
}

function meeting(a: Rider, others: Rider[], p: Plan, roll: number) {
  if (
    p.rain ||
    p.hour < 6 ||
    p.hour >= 22 ||
    a.edge.width < 1.2 ||
    roll > (a.group ? 0.3 : 0.1)
  )
    return;
  for (const b of others) {
    if (
      a.id >= b.id ||
      !available(b) ||
      b.edge !== a.edge ||
      a.group !== b.group ||
      b.kind === "runner"
    )
      continue;
    const gap = distance(a, b);
    if (gap < 0.85 || gap > 2.2) continue;
    const stay = 3 + random(a.seed + b.seed) * 5;
    intend(a, "chat", a.s + 0.5, stay, undefined, b.id);
    intend(b, "chat", b.s + 0.5, stay, undefined, a.id);
    return;
  }
}

function planVisit(a: Rider, others: Rider[], p: Plan) {
  const e = a.edge;
  const roll = random(a.seed + e.id * 257 + p.window * 31);
  // Limit each walker to one decision on a given block per time window.
  if (a.considered === e && a.period === p.window) return;
  a.considered = e;
  a.period = p.window;
  const site = destinationOn(e);
  const handsFree = () => appearance(a.seed, a.kind).profile !== "shopper";
  const linger = random(a.seed + e.id);
  if (
    !a.group &&
    site &&
    visitingTime(p, site.purpose) &&
    (site.purpose !== "photo" || handsFree()) &&
    a.kind !== "runner" &&
    roll < (site.purpose === "photo" ? 0.34 : p.rush ? 0.83 : 0.56)
  ) {
    let stop = site.s;
    // Join the tail on this directed footway, never step backwards or onto a stripe.
    for (const other of others) {
      const ticket = other.visit;
      if (ticket?.edge === e && ticket.activity === site.purpose)
        stop = Math.min(stop, ticket.stop - 0.94);
    }
    if (stop - a.s >= 18) {
      a.considered = undefined;
      return;
    }
    if (stop > a.s + 0.3) {
      intend(
        a,
        site.purpose,
        stop,
        site.purpose === "photo" ? 3 + linger * 2 : 6 + linger * 11,
        site,
      );
      return;
    }
  }
  if (others.some((b) => b.visit && distance(a, b) < 3.5)) return;
  if (a.group) return meeting(a, others, p, roll);
  const stop = a.s + Math.min(1.9, e.length - a.s - 1.6);
  if (e.zone === 4 && !p.rain && p.hour >= 5 && p.hour < 19.5 && handsFree()) {
    if (
      (a.kind === "runner" && roll < 0.35) ||
      (roll < 0.12 && (p.hour < 9 || p.hour > 16))
    )
      return intend(a, "stretch", stop, 4 + 5 * linger);
    if (roll > 0.9 && p.hour >= 6 && a.kind !== "shopper")
      return intend(a, "photo", stop, 3 + linger * 2);
  }
  if (a.kind === "runner") return;
  if (
    ((e.zone === 1 && p.shops) ||
      (e.zone === 6 && p.dining) ||
      (a.target?.kind === 3 && p.shops)) &&
    roll < (a.kind === "shopper" ? 0.7 : 0.22)
  ) {
    if (a.target?.kind === 3 && e.length - a.s > 18) {
      a.considered = undefined;
      return;
    }
    return intend(
      a,
      "shop",
      a.target?.kind === 3 ? e.length - 1.6 : stop,
      3 + 6 * linger,
    );
  }
  if (
    (e.zone === 2 ||
      e.zone === 5 ||
      e.zone === 6 ||
      (site && site.purpose !== "photo")) &&
    p.hour >= 6 &&
    p.hour < 23 &&
    roll > (p.rush ? 0.78 : 0.91)
  )
    return intend(a, "auto", stop, 5 + 9 * linger);
  meeting(a, others, p, roll);
}

function takeCover(a: Rider, others: Rider[], shops: readonly Shop[]) {
  let stop = shelterOn(a.edge, shops);
  if (stop === undefined) return;
  // Line up behind whoever reached this cover first.
  for (const other of others) {
    const ticket = other.visit;
    if (ticket?.edge === a.edge && ticket.activity === "shelter")
      stop = Math.min(stop, ticket.stop - 0.7);
  }
  if (stop <= a.s + 0.3) return;
  intend(a, "shelter", stop, 1e6);
  if (a.visit) a.visit.until = a.life + 60;
}

function leave(a: Rider) {
  a.visit = undefined;
  a.resume = a.life + 14 + random(a.seed + a.stops) * 24;
}

// Use the existing steering neighbourhood. No global actor scan or
// retained reference to another pooled rider.
export function outing(
  a: Rider,
  others: Rider[],
  p: Plan,
  decide: boolean,
  shops: readonly Shop[] = [],
) {
  const soaked = p.rain && caughtOut(a.seed, a.kind);
  // Rain ends whatever a walker without an umbrella had stopped to do.
  if (soaked && a.visit && a.visit.activity !== "shelter") a.visit = undefined;
  if (soaked) {
    // Couriers are excluded by caughtOut; children shelter like anyone else.
    if (!a.visit && !a.walkMate && !a.seated && !a.exit && !a.pass)
      takeCover(a, others, shops);
  } else if (decide && available(a)) planVisit(a, others, p);
  const v = a.visit;
  if (!v) return Infinity;
  if (
    a.edge !== v.edge ||
    a.pass ||
    a.life >= v.until ||
    (v.activity === "shelter" && !soaked) ||
    (v.activity === "shop" && !(a.edge.zone === 6 ? p.dining : p.shops)) ||
    (v.activity === "stretch" && (p.rain || p.hour >= 19.5 || p.hour < 5)) ||
    ((v.activity === "photo" ||
      v.activity === "bus" ||
      v.activity === "rail" ||
      v.activity === "metro") &&
      !visitingTime(p, v.activity)) ||
    (v.activity === "auto" &&
      (p.hour < 6 ||
        p.hour >= 23 ||
        others.some(
          (b) =>
            b.motor &&
            (b.kind === "auto" || b.kind === "eauto") &&
            b.speed < 0.4 &&
            distance(a, b) < 4,
        ))) ||
    (v.activity === "chat" &&
      !others.some(
        (b) =>
          b.id === v.partner && b.visit?.partner === a.id && distance(a, b) < 3,
      ))
  ) {
    leave(a);
    return Infinity;
  }
  const gap = v.stop - a.s;
  if (gap > 0.06) return Math.sqrt(3.8 * gap);
  if (v.stay > 0) {
    v.until = a.life + v.stay;
    v.stay = 0;
  }
  return 0;
}

// Guide a pair by relative progress, allowing the dog to pause and sniff.
// Never slow down a companion on a zebra.
export function walkTogether(a: Rider, others: Rider[]) {
  if (!a.walkMate) return 1;
  const partner = others.find((b) => b.id === a.walkMate);
  if (
    !partner ||
    partner.walkMate !== a.id ||
    distance(a, partner) > 7 ||
    partner.exit
  ) {
    a.walkMate = undefined;
    return 1;
  }
  if (a.edge.kind !== 1 || a.target?.kind === 2) return 1;
  if (
    a.kind !== "dog" &&
    a.edge === partner.edge &&
    partner.target &&
    partner.link &&
    !a.pass
  ) {
    a.target = partner.target;
    a.link = partner.link;
  }
  const ahead =
    (partner.y - a.y) * Math.cos(a.yaw) - (partner.x - a.x) * Math.sin(a.yaw);
  const lead = a.kind === "dog" ? 1.45 : -1.45;
  return Math.min(1.35, Math.max(0.18, 1 + (ahead + lead) * 0.36));
}

const labels: Record<Activity, string> = {
  bus: "at bus stops",
  metro: "at metro entrances",
  rail: "at railway stations",
  shop: "browsing",
  photo: "taking photos",
  auto: "waiting for autos",
  stretch: "stretching",
  chat: "talking",
  shelter: "sheltering from rain",
};

export function activitySummary(actors: Rider[], view: Point) {
  const counts = new Map<string, number>();
  for (const a of actors) {
    if (a.motor || a.exit || isAnimal(a.kind) || distance(a, view) > 70)
      continue;
    const label = a.seated
      ? "seated"
      : a.walkMate
        ? "walking dogs"
        : a.visit?.stay === 0 && a.speed < 0.2
          ? labels[a.visit.activity]
          : a.edge.kind === 3
            ? "at entrances"
            : undefined;
    if (label) counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  return Array.from(counts, ([label, count]) => count + " " + label).join(
    " · ",
  );
}
