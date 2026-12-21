import {
  animalSpeed,
  footprint,
  isAnimal,
  localAnimal,
  type Species,
} from "./animals";
import type { Stop } from "./destinations";
import { commuters } from "./commuters";
import { intend } from "./outings";
import { minLane } from "./junctions";
import { vehicleModel } from "./vehicle-model";
import { fleetStyle } from "./fleet-style";
import { at, distance, type Edge, type Network } from "./network";
import { collection, choose, type Rider } from "./routing";
import {
  demand,
  destination,
  hash,
  person,
  random,
  vehicle,
  type Plan,
} from "./schedule";
import type { Frame, Point } from "./types";
import { clearance, overlaps, space } from "./spacing";
export type Candidate = {
  edge: Edge;
  s: number;
  d: number;
  lane: number;
  seed: number;
  group: number;
  member: number;
  publicService?: boolean;
  boarding?: Stop;
};
export function candidates(
  network: Network,
  center: Point,
  radius: number,
  plan: Plan,
  generation: number,
  flight: boolean,
) {
  const result: Candidate[] = [];
  for (const id of network.nearby(center, radius)) {
    const edge = network.edges[id];
    if (edge.kind >= 2 || edge.length < 2) continue;
    const motor = edge.kind === 0;
    if (motor && (!edge.next.length || edge.length < 5)) continue;
    const salt = hash(plan.salt + generation * 1693 + id * 7919);
    let density = demand(plan, edge.zone, motor);
    const corridor = motor && edge.width >= 7 && network.remaining(7, id) > 235;
    if (edge.zone === 0 && !corridor)
      density *= motor ? Math.sqrt(network.settlement) : network.settlement;
    if (corridor) density *= plan.rush ? 1.6 : 1.32;
    if (flight) density *= motor ? 0.58 : 0.17;
    const count = Math.min(
      Math.ceil(edge.length / (motor ? 9 : 4)),
      Math.floor((edge.length * density) / (motor ? 43 : 22) + random(salt)),
    );
    // Reserve one slot on sustained arterial runs at peak times. The
    // separation, clearance, road direction and continuation tests still apply.
    const bus =
      corridor &&
      edge.airport &&
      edge.width >= 8 &&
      edge.length >= 108 &&
      plan.hour >= 5.5 &&
      plan.hour < 23 &&
      (plan.rush || random(salt + 307) < 0.48)
        ? Math.floor(count * (0.22 + random(salt + 302) * 0.49))
        : -1;
    for (let i = 0; i < count; i++) {
      const lane = hash(salt + i * 7919);
      const s = ((i + 0.17 + 0.66 * random(lane)) * edge.length) / count;
      const d = distance(center, at(edge, s));
      if (d >= radius) continue;
      const family =
        !motor &&
        edge.length > 8 &&
        random(lane + 81) < (plan.free ? 0.32 : 0.19);
      const members = family ? (random(lane - 2) < 0.32 ? 3 : 2) : 1;
      for (let member = 0; member < members; member++) {
        if (s - member * 1.12 < 0.02) break;
        result.push({
          edge,
          publicService: i === bus,
          s: s - member * 1.12,
          d,
          lane,
          seed: hash(lane + member),
          group: family ? lane : 0,
          member,
        });
      }
    }
  }
  result.sort((a, b) => a.d - b.d);
  return result;
}
function kindFor(
  c: Candidate,
  p: Plan,
  network: Network,
  counts?: Record<Species, number>,
) {
  const { edge: e, seed } = c;
  if (e.kind !== 0) {
    if (c.member === 2 || (c.member === 1 && p.free && random(seed) < 0.27))
      return "child";
    const animal =
      counts && !c.group
        ? localAnimal(e, seed, p, counts, network.edges)
        : undefined;
    if (animal) return animal;
    // Many café approaches are tagged residential up to the entrance spur.
    const dining =
      !c.group &&
      p.dining &&
      e.next.some((id) => {
        const next = network.edges[id];
        return next.kind === 3 && next.zone === 6;
      });
    const kind = person(p, e.zone, seed, dining);
    return c.group &&
      (kind === "runner" ||
        kind === "delivery" ||
        kind === "milk" ||
        kind === "newspaper")
      ? "casual"
      : kind;
  }
  const model = (role: string) => vehicleModel(role, p, e.zone, e.width, seed);
  const k = model(
    c.publicService
      ? random(seed + 851) < 0.22
        ? "airport"
        : "bus"
      : vehicle(p, e.width, e.airport, e.zone, seed),
  );
  const style = fleetStyle(k, seed);
  if (style.width > 1.8 && e.width < 7)
    return random(seed + 55) < 0.36
      ? "auto"
      : model(random(seed + 32) < 0.56 ? "bike" : "scooter");
  if (
    (style.length > 5 && e.length < 26) ||
    e.width < minLane(style.width, style.length)
  )
    return model("hatch");
  return k;
}
function cruise(kind: string, c: Candidate, p: Plan) {
  const r = random(c.lane + 7);
  if (c.edge.kind === 0)
    return (p.rush ? 5.1 : 7.2) * (p.rain ? 0.82 : 1) * (0.81 + 0.44 * r);
  if (isAnimal(kind)) return animalSpeed(kind, c.seed, r);
  if (c.group) return 0.94 + 0.32 * r;
  return (
    (kind === "runner"
      ? 2.55
      : kind === "senior"
        ? 0.92
        : kind === "office"
          ? 1.52
          : 1.29) *
    (0.79 + 0.41 * r) *
    (p.rain ? 1.1 : 1)
  );
}
export function spawn(
  c: Candidate,
  p: Plan,
  id: number,
  network: Network,
  reuse?: Rider,
  kind = kindFor(c, p, network),
) {
  const { edge, seed, group, lane, s } = c;
  const motor = edge.kind === 0;

  const { x, y, yaw } = at(edge, s);
  const { width, length } = motor
    ? fleetStyle(kind, seed)
    : isAnimal(kind)
      ? footprint(kind, seed)
      : { width: 0.47, length: 0.46 };
  const speed = cruise(kind, c, p);
  const a: Rider = Object.assign(reuse ?? {}, {
    edge,
    s,
    id,
    seed,
    x,
    y,
    yaw,
    z: 0,
    oldX: x,
    oldY: y,
    oldYaw: yaw,
    group,
    lane,
    kind,
    motor,
    width,
    length,
    goal: isAnimal(kind) ? edge.zone : destination(p, kind, edge.zone, lane),
    cruise: speed,
    desired: speed,
    pickup: Infinity,
    pullout: 0,
    speed,
    travel: 0,
    previousTravel: 0,
    pitch: 0,
    braking: false,
    attention: 0,
    talk: 0,
    checking: 0,
    rest: 0,
    alert: 0,
    seated: false,
    member: c.member,
    abreast: false,
    turn: 0,
    waiting: 0,
    committed: false,
    redGap: Infinity,
    resume: motor ? 0 : random(seed + 321) * 4,
    visit: undefined,
    period: undefined,
    considered: undefined,
    walkMate: undefined,
    recent: undefined,
    cameraLift: 0,
    stretch: 0,
    hail: 0,
    pass: undefined,
    escapeUntil: 0,
    escapeSide: 0,
    envelope: width * 0.5,
    lateral: 0,
    exit: false,
    offDuty: false,
    life: 0,
    pause: 0,
    last: -1,
    stops: 0,
  });
  choose(a, network, p);
  collection(a, p);
  return a;
}
export function capacity(frame: Frame, p: Plan, zone: number) {
  const flight = frame.height > 95;
  const scale =
    (frame.eco ? 0.48 : frame.compact ? 0.7 : 1) *
    Math.min(1.3, Math.sqrt(p.density));
  // Pool ceilings follow the local catchment as well as the network-wide
  // rush. Saturated markets should still empty out after closing.
  const cap = (motor: boolean) => {
    const base = motor ? p.flow.cars : p.flow.walk;
    const local = demand(p, zone, motor) / Math.max(0.01, p.density);
    const peak = motor ? 0.94 : 0.87;
    return Math.min(1, (0.72 * base + 0.28 * local) / peak);
  };
  return {
    maxMotor: Math.round((flight ? 255 : 95) * scale * cap(true)),
    maxPeople: Math.round(
      (flight ? 120 : 152) * scale * cap(false) * (p.rain ? 0.62 : 1),
    ),
  };
}
export function replenish(
  actors: Rider[],
  pool: Rider[],
  net: Network,
  center: Point,
  p: Plan,
  frame: Frame,
  radius: number,
  initial: boolean,
  generation: number,
  serial: () => number,
  limits: ReturnType<typeof capacity>,
  budget = Infinity,
  waiting = new Map<Edge, number>(),
  maySpawn?: (a: Rider) => boolean,
) {
  const flight = frame.height > 95;
  const { maxMotor, maxPeople } = limits;
  const index = space();
  let animals = 0;
  const counts = { cat: 0, dog: 0, cow: 0, goat: 0 };
  const animalCap = frame.eco ? 1 : frame.compact ? 2 : 4;
  let motors = 0,
    people = 0;
  function insert(a: Rider) {
    if (isAnimal(a.kind)) {
      counts[a.kind]++;
      animals++;
    }
    if (a.motor) motors++;
    else people++;
    index.insert(a);
  }
  // Stop seeding extra arrivals into queues. Take one snapshot per
  // replenishment so the next wave can use the road as soon as it clears.

  for (const a of actors) {
    insert(a);
    if (a.motor && a.edge.id >= 0 && a.waiting >= 0.5 && !a.pause)
      waiting.set(a.edge, (waiting.get(a.edge) ?? 0) + 1);
  }
  const next = candidates(net, center, radius, p, generation, flight);
  if (initial && frame.walk) next.unshift(...commuters(net, center, p));
  let cars = budget,
    walkers = budget;
  const neighbors: Rider[] = [];
  for (const c of next) {
    if (
      c.edge.kind === 0
        ? motors >= maxMotor || cars <= 0
        : people >= maxPeople || walkers <= 0
    )
      continue;
    if ((waiting.get(c.edge) ?? 0) >= 3) continue;
    if (!initial && c.d < Math.min(65, radius * 0.47)) {
      const pos = at(c.edge, c.s);
      const theta = (frame.heading * Math.PI) / 180;
      if (
        distance(frame, pos) < 12 ||
        (pos.x - frame.x) * Math.sin(theta) +
          (pos.y - frame.y) * Math.cos(theta) >
          -1
      )
        continue;
    }
    if (
      !initial &&
      generation > 0 &&
      random(c.lane) < (c.edge.kind === 0 ? 0.81 : 0.7)
    )
      continue;
    let a = spawn(
      c,
      p,
      serial(),
      net,
      pool.pop(),
      c.boarding
        ? p.rush
          ? "office"
          : "casual"
        : kindFor(c, p, net, animals < animalCap ? counts : undefined),
    );
    if (
      a.motor &&
      (!a.target ||
        net.remaining(minLane(a.width, a.length), c.edge.id) - c.s < 165) &&
      c.edge.width > 4
    ) {
      const smallAuto =
        c.edge.width >= 5.6 &&
        a.width > 1.8 &&
        net.remaining(5.6, c.edge.id) - c.s > 165 &&
        random(c.seed + 893) < 0.6;
      a = spawn(
        c,
        p,
        a.id,
        net,
        a,
        smallAuto
          ? "auto"
          : vehicleModel(
              vehicle(p, 4, 0, c.edge.zone, c.seed),
              p,
              c.edge.zone,
              4,
              c.seed,
            ),
      );
    }
    const padding = a.motor ? 5 : c.group || c.boarding ? 0.23 : 1;
    if (
      (a.motor &&
        (!a.target ||
          (maySpawn && !maySpawn(a)) ||
          net.remaining(minLane(a.width, a.length), c.edge.id) - c.s < 38)) ||
      (frame.walk && clearance(frame, a) < 2.8) ||
      index
        .around(a, neighbors)
        .some(
          (b) => overlaps(a, b) || clearance(b, a) < padding + b.length * 0.45,
        )
    ) {
      pool.push(a);
      continue;
    }
    if (c.boarding) {
      intend(
        a,
        c.boarding.purpose,
        c.boarding.s,
        7 + random(a.seed) * 12,
        c.boarding,
      );
      a.considered = a.edge;
      a.period = p.window;
    }
    actors.push(a);
    insert(a);
    if (
      a.kind === "dog" &&
      !flight &&
      people < maxPeople &&
      walkers > 1 &&
      !p.rain &&
      p.hour >= 5 &&
      p.hour < 21 &&
      c.s > 2.5 &&
      c.edge.width >= 1.2 &&
      (c.edge.zone === 4 || random(c.seed + 72) < 0.45)
    ) {
      const human = spawn(
        { ...c, s: c.s - 1.55, seed: hash(c.seed + 83) },
        p,
        serial(),
        net,
        pool.pop(),
        "casual",
      );
      if (
        human.target &&
        (!frame.walk || clearance(frame, human) > 2.8) &&
        !index.around(human, neighbors).some((b) => overlaps(human, b))
      ) {
        a.walkMate = human.id;
        human.walkMate = a.id;
        human.target = a.target;
        human.link = a.link;
        actors.push(human);
        insert(human);
        walkers--;
      } else pool.push(human);
    }
    if (a.motor) cars--;
    else walkers--;
    if (cars <= 0 && walkers <= 0) break;
    if (motors >= maxMotor && people >= maxPeople) break;
  }
}
