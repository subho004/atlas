import { angle, distance } from "./network";
import { random } from "./schedule";
import type { Frame, Point } from "./types";
import type { Rider } from "./routing";
import type { Habitat, Support } from "./birds-sites";

type Flight = {
  start: number;
  duration: number;
  from: Support & { yaw: number };
  to: Support;
  toPerch: boolean;
  diverted: boolean;
};
type Bird = {
  site: Habitat;
  perched: boolean;
  tick: number;
  arrival: number;
  depart: number;
  yaw: number;
  flight?: Flight;
};
export type BirdSample = Support & {
  yaw: number;
  phase: number;
  step: number;
  walking: number;
  peck: number;
  bank: number;
};
const bearing = (a: Point, b: Point) => Math.atan2(a.x - b.x, b.y - a.y);
export function ease(n: number) {
  const t = Math.max(0, Math.min(n, 1));
  return t * t * (3 - 2 * t);
}

export function bird(site: Habitat, t: number, rain: boolean): Bird {
  const perched = rain || random(site.id + 172) < 0.23;
  return {
    site,
    perched,
    tick: Math.floor(t * 20),
    arrival: t,
    depart: t + 5 + random(site.id + 51) * 14,
    yaw: bearing(site.feed, site.roost) + (perched ? 0 : Math.PI),
  };
}

function rest(q: Bird, t: number): BirdSample {
  const { site, perched } = q;
  const p = perched ? site.roost : site.feed;
  const time = (t - q.arrival) * (0.84 + 0.32 * random(site.id + 1));
  const cycle = Math.floor(time / 3.3),
    v = time / 3.3 - cycle;
  const walk = perched ? 0 : ease((v - 0.05) / 0.4);
  const forward = cycle % 2 === 0;
  const length = 0.276 * (site.crow ? 1.26 : 1) * site.scale;
  const d = perched ? 0 : length * (forward ? walk : 1 - walk);
  const yaw =
    q.yaw +
    (perched ? 0 : Math.PI * ((forward ? 0 : 1) + ease((v - 0.78) / 0.21)));
  const when = 0.53 + 0.13 * random(site.id + cycle + 51);
  const peck =
    perched || random(site.id + cycle + 72) < 0.22
      ? 0
      : Math.max(0, 1 - ((v - when) / 0.1) ** 2) ** 3;
  return {
    x: p.x - Math.sin(q.yaw) * d,
    y: p.y + Math.cos(q.yaw) * d,
    z: p.z + site.slope * d,
    yaw,
    phase: -1,
    bank: 0,
    peck,
    step: 4 * Math.PI * walk,
    walking: Math.sin(Math.PI * walk),
  };
}

function flightPath(f: Flight, t: number, id: number): BirdSample {
  const u = Math.min(1, Math.max(0, (t - f.start) / f.duration));
  const { from, to } = f;
  const aim = bearing(from, to);
  const advance = ease(u);
  const side =
    Math.sin(Math.PI * advance) * (random(id + 11) > 0.5 ? 0.23 : -0.23);
  const climb =
    (f.diverted ? Math.max(0.35, Math.min(1.06, 2.75 + to.z - from.z)) : 2.24) *
    4 *
    u *
    (1 - u);
  const flare = ease((1 - u) / 0.09);
  const swing = Math.atan2(
    side * Math.PI * Math.cos(Math.PI * advance),
    Math.max(0.3, distance(from, to)),
  );
  const yaw = from.yaw + angle(aim - from.yaw) * ease(u / 0.2) - swing;
  return {
    x: from.x + (to.x - from.x) * advance + side * Math.cos(aim),
    y: from.y + (to.y - from.y) * advance + side * Math.sin(aim),
    z: from.z + (to.z - from.z) * advance + climb * flare,
    yaw,
    phase: u,
    bank: -side * 0.67,
    step: 0,
    walking: 0,
    peck: 0,
  };
}

export function sampleBird(q: Bird, t: number) {
  return q.flight ? flightPath(q.flight, t, q.site.id) : rest(q, t);
}

type Listener = Pick<Frame, "x" | "y" | "height">;
type Mover = Pick<Rider, "x" | "y" | "yaw" | "speed" | "motor">;
function disturbed(
  p: Point,
  view: Listener,
  actors: readonly Mover[],
  radius: number,
) {
  if (view.height < 3 && distance(view, p) < radius) return true;
  for (const a of actors) {
    const dx = a.x - p.x,
      dy = a.y - p.y;
    if (Math.abs(dx) > 10 || Math.abs(dy) > 10) continue;
    const reach = radius + (a.motor ? 1.4 : 0);
    if (dx * dx + dy * dy < reach * reach) return true;
    if (a.speed > 0.5) {
      const predict = Math.min(4, a.speed * 0.3);
      if (
        Math.hypot(
          dx - Math.sin(a.yaw) * predict,
          dy + Math.cos(a.yaw) * predict,
        ) < reach
      )
        return true;
    }
  }
  return false;
}

function launch(q: Bird, t: number, toPerch: boolean) {
  const from = sampleBird(q, t);
  const to = toPerch ? q.site.roost : q.site.feed;
  const duration = 0.88 + distance(from, to) / (q.site.crow ? 7 : 8.2);
  q.flight = { start: t, duration, from, to, toPerch, diverted: !!q.flight };
}

function settle(q: Bird, f: Flight) {
  q.perched = f.toPerch;
  q.arrival = f.start + f.duration;
  q.depart = q.arrival + (q.perched ? 5 : 9) + 13 * random(q.site.id + q.tick);
  q.yaw = bearing(f.from, f.to);
  q.flight = undefined;
}

// Activity has a fixed 20 Hz clock independent of pose sampling and model LOD.
export function moveBird(
  q: Bird,
  seconds: number,
  view: Listener,
  actors: readonly Mover[],
  rain: boolean,
) {
  const end = Math.floor(seconds * 20 + 1e-7);
  while (q.tick < end) {
    const t = ++q.tick / 20;
    const f = q.flight;
    if (f) {
      if (t >= f.start + f.duration) settle(q, f);
      else if (
        t - f.start > 0.37 * f.duration &&
        disturbed(f.to, view, actors, 1.38)
      )
        launch(q, t, !f.toPerch);
      continue;
    }
    if (rain && q.perched) continue;
    const p = sampleBird(q, t);
    if (
      !rain &&
      t < q.depart &&
      !disturbed(p, view, actors, q.perched ? 1.1 : 2.24)
    )
      continue;
    const target = q.perched ? q.site.feed : q.site.roost;
    if (!disturbed(target, view, actors, 1.8)) launch(q, t, !q.perched);
  }
}
