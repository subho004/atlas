import { clearOfPaint, stopRadius } from "./stop-clearance";
import type { Shop } from "../shopfronts";
import { caughtOut } from "./weather-wear";
import { outing, walkTogether } from "./outings";
import { trafficControl } from "./signals";
import { districtFlow } from "./district-flow";
import { giveWay } from "./city-drive";
import { cornerSpeed, driveRate } from "./dynamics";
import { benches, occupy, seatCapacity } from "./seating";
import { respond } from "./encounters";
import { animalPace, isAnimal } from "./animals";
import { localAccess } from "./access";
import { queued, tryPass } from "./passing";
import { junctionLimit } from "./junctions";
import { angle, distance, segment, type Edge, type Network } from "./network";
import { capacity, replenish } from "./population";
import { passParked } from "./kerb";
import { collect, move, nextBend, reconsider, type Rider } from "./routing";
import { destination, schedule, zones, type Plan } from "./schedule";
import { clearance, overlaps, playerBox, safeSpeed, space } from "./spacing";
import type { Frame, Point } from "./types";

const dt = 1 / 20;
function limit(a: Rider, plan: Plan) {
  if (a.exit || a.pause > 0) return 0;
  if (isAnimal(a.kind) && a.edge.kind === 1 && a.edge.id >= 0)
    return (
      a.cruise * Math.max(a.alert ?? 0, animalPace(a.kind, a.life, a.seed))
    );
  if (a.pass) return Math.min(1.35, a.cruise);
  if (!a.motor) {
    // Without an umbrella, hurry for cover.
    if (plan.rain && caughtOut(a.seed, a.kind))
      return Math.max(2.6, a.cruise * 1.9);
    return a.cruise * (a.edge.kind === 2 ? 1.12 : 1);
  }
  const road = a.edge.width;
  let target = Math.min(a.cruise, road < 5 ? 3.5 : road < 7 ? 4.9 : 8.4);
  target = Math.min(target, cornerSpeed(a, plan.rain));
  if (a.length > 5) target = Math.min(target, 6.3);
  if (plan.rain) target *= 0.91;
  return target;
}

export function simulation(
  graph: Network,
  fixtures: readonly number[][] = [],
  shops: readonly Shop[] = [],
) {
  const flow = districtFlow(graph);
  const { gapAtLight, maySpawn } = trafficControl(graph);
  let overview = false;
  const seats = benches(fixtures);
  const net = localAccess(graph);
  const active: Rider[] = [],
    pool: Rider[] = [],
    neighbors: Rider[] = [];
  let passenger: Rider | undefined;
  const index = space();
  let serial = 0,
    ticks = 0,
    carry = 0,
    generation = 0;
  let replay = -1,
    turnover = 0,
    zone = 0,
    lastAnchor: Point | undefined;
  let plan: Plan | undefined;
  let radius = 0,
    seatLimit = 0,
    quality = 0;
  const next = () => ++serial;
  function recycle(i: number) {
    const a = active[i];
    const b = active.pop();
    if (b && b !== a) active[i] = b;
    a.trip = undefined;
    pool.push(a);
  }
  function populate(view: Frame, p: Plan, reset: boolean, refresh: boolean) {
    const flight = view.height > 95;
    const yaw = (view.heading * Math.PI) / 180;
    const forward = flight ? Math.min(600, view.height * 1.42) : 0;
    const center = {
      x: view.x - Math.sin(-yaw) * forward,
      y: view.y + Math.cos(yaw) * forward,
    };
    radius = flight
      ? Math.min(790, view.height * 1.38 + 140)
      : view.compact || view.eco
        ? 128
        : 186;
    const relocated =
      !lastAnchor || distance(center, lastAnchor) > radius * 0.68;
    const changed =
      !lastAnchor || distance(center, lastAnchor) > Math.min(35, radius * 0.19);
    if (!reset && !refresh && !changed) return;
    if (reset || changed) zone = Math.max(0, zones.indexOf(district(view)));
    const limits = capacity(view, p, zone);
    let surplusCars = -limits.maxMotor,
      surplusPeople = -limits.maxPeople;
    for (const a of active)
      if (a.motor) surplusCars++;
      else surplusPeople++;
    const retiredQueue = new Map<Edge, number>();
    let departures = 36;
    const seated = seats.length && !reset ? active.filter((a) => a.seated) : [];
    const excess =
      seated.length > seatLimit
        ? new Set(
            seated
              .sort((a, b) => distance(a, view) - distance(b, view))
              .slice(seatLimit),
          )
        : undefined;
    for (let i = active.length - 1; i >= 0; i--) {
      const a = active[i];
      if (a === passenger || (!reset && a.id === view.drive?.id)) continue;
      const d = distance(a, center);
      const ahead =
        (a.x - view.x) * Math.sin(yaw) + (a.y - view.y) * Math.cos(yaw);
      const outside = d > 78 || (ahead < 0.47 * d && d > 12);
      const remote = outside || (turnover > 0 && d > (a.motor ? 64 : 53));
      const spent =
        a.exit ||
        a.life > 150 ||
        (a.waiting > 10 && !Number.isFinite(a.redGap));
      const surplus = a.motor ? surplusCars : surplusPeople;
      const leaving =
        departures > 0 &&
        (surplus > 0 || a.offDuty) &&
        remote &&
        a.edge.kind !== 2 &&
        !a.committed;
      if (
        leaving ||
        reset ||
        d > radius * 1.12 ||
        (a.seated && (d > 65 || excess?.has(a))) ||
        (outside && spent)
      ) {
        if (!reset && a.motor && a.waiting >= 0.5 && !a.pause)
          retiredQueue.set(a.edge, (retiredQueue.get(a.edge) ?? 0) + 1);
        if (a.motor) surplusCars--;
        else surplusPeople--;
        if (leaving) departures--;
        recycle(i);
      }
    }
    if (reset || changed) net.focus(center);
    if (p.density > 0)
      replenish(
        active,
        pool,
        net,
        center,
        p,
        view,
        radius,
        reset || relocated,
        generation,
        next,
        limits,
        reset || relocated || !turnover ? Infinity : 20,
        retiredQueue,
        maySpawn,
      );
    if (seats.length) occupy(seats, view, p, active, pool, next, net);
    lastAnchor = center;
  }
  function step(view: Frame, p: Plan) {
    ticks++;
    if (ticks % 120 === 0) generation++;
    if (ticks % (turnover > 0 ? 5 : 10) === 0) {
      populate(view, p, false, ticks % 120 === 0 || turnover > 0);
      if (turnover > 0) turnover--;
    }
    // The occupied car is already present in the same collision index.
    const player = view.walk && !view.drive ? playerBox(view) : undefined;
    // One scratch footprint and collision callback per tick. move() is
    // synchronous and the same neighbourhood buffer is reused each time.
    const box = { x: 0, y: 0, yaw: 0, width: 0, length: 0 };
    function allowed(position: Point, yaw: number, a: Rider) {
      if (a === passenger && view.drive?.ready && !view.drive.ready(position))
        return false;
      box.x = position.x;
      box.y = position.y;
      box.yaw = yaw;
      box.width = a.width;
      box.length = a.length;
      if (
        player &&
        overlaps(box, player) &&
        (!overlaps(a, player) || clearance(player, box) < clearance(player, a))
      )
        return false;
      for (const b of neighbors) if (overlaps(box, b)) return false;
      return true;
    }
    function canAlight(a: Rider) {
      return (
        clearOfPaint(a.x, a.y, stopRadius(a)) &&
        (!view.drive?.canAlight || view.drive.canAlight(a))
      );
    }
    index.clear();
    for (const a of active) {
      index.insert(a);
      if (a.motor) {
        a.redGap = gapAtLight(a, ticks * dt, p.rain);
        if (a.life === 0 && a !== passenger)
          a.speed = Math.min(
            a.speed,
            Math.sqrt((p.rain ? 3.8 : 5.2) * a.redGap),
          );
      }
    }
    for (const a of active) {
      a.previousTravel = a.travel;
      a.oldX = a.x;
      a.oldY = a.y;
      a.oldYaw = a.yaw;
      a.life += dt;
      a.pause = Math.max(0, a.pause - dt);
      const left = a.edge.length - a.s;
      const offset = a.lateral;
      if (a.exit || (a === passenger && !a.trip)) {
        a.speed = 0;
        continue;
      }
      if (
        (a.motor || Number.isFinite(a.pickup)) &&
        a !== passenger &&
        a.pause === 0
      )
        collect(a, p, net);
      // Steering may run less frequently. Keep physical separation at 20 Hz,
      // including for a bus entering the viewer's street from the far field.
      const d2 = (a.x - view.x) ** 2 + (a.y - view.y) ** 2 + view.height ** 2;
      const stride = d2 > 150 ** 2 ? 4 : d2 > 80 ** 2 ? 2 : 1;
      const nearby = index.around(a, neighbors);
      if (a.seated) {
        if (d2 < 60 ** 2 && (ticks + a.seed) % 3 === 0)
          respond(a, nearby, player, p, dt * 3);
        continue;
      }
      const pedal = view.drive?.id === a.id ? view.drive.pedal : undefined;
      if (ticks === 1 || (ticks + a.seed) % stride === 0) {
        const visitSpeed =
          !a.motor && (d2 < 70 ** 2 || a.visit)
            ? outing(
                a,
                nearby,
                p,
                d2 < 70 ** 2 &&
                  (!player || d2 > 5.5 ** 2) &&
                  (ticks + a.seed) % 10 === 0,
                shops,
              )
            : Infinity;
        if (player && a.pause === 0 && visitSpeed !== 0)
          tryPass(a, view, nearby);
        a.turn = nextBend(a);
        if (a === passenger && a.trip) {
          const next = a.trip.path[segment(a.edge, a.s)];
          a.edge.width = (next as Point & { width?: number })?.width ?? 6;
        }
        if (!a.motor && d2 >= 85 ** 2) {
          a.cameraLift =
            a.stretch =
            a.hail =
            a.alert =
            a.attention =
            a.talk =
            a.checking =
            a.rest =
              0;
          a.abreast = false;
        }
        const pace =
          !a.motor && d2 < 85 ** 2
            ? respond(a, nearby, player, p, dt * stride) *
              walkTogether(a, nearby)
            : pedal === undefined
              ? 1
              : pedal < 0
                ? 0
                : 0.72 + 0.28 * pedal;
        const cruise =
          Math.min(
            limit(a, p),
            a === passenger
              ? Math.sqrt(
                  ((p.rain ? 2 : 3.2) * 7) / Math.max(0.01, Math.abs(a.turn)),
                )
              : Infinity,
          ) * pace;
        a.desired = safeSpeed(
          a,
          nearby,
          player,
          Math.min(
            visitSpeed,
            Number.isFinite(a.redGap)
              ? cruise
              : junctionLimit(a, nearby, cruise),
          ),
          p.rain,
          dt * stride,
        );
      }
      const trip = a.trip;
      const stopAt =
        trip?.end === a.edge ? Math.max(0, trip.stop - a.s) : Infinity;
      const target =
        a.pause > 0
          ? 0
          : Math.min(
              a.desired,
              Math.sqrt((p.rain ? 3.8 : 5.2) * (a.redGap ?? Infinity)),
              Math.sqrt(4.9 * (trip?.remaining ?? Infinity)),
              Math.sqrt(4.9 * Math.max(0, a.pickup - a.s)),
            );
      const rate = a.motor ? driveRate(a, target, p.rain) : 2.95;
      const speed =
        a.speed + Math.max(-rate * dt, Math.min(rate * dt, target - a.speed));
      a.braking = a.motor && (speed < a.speed - 0.04 || speed < 0.1);
      a.speed = speed;
      if (a.pause > 0) continue;
      const edge = a.edge,
        before = a.s;
      if (a !== passenger && a.motor) passParked(a, nearby, offset, dt);
      if (a === passenger && view.drive?.room && view.drive.pedal >= 0)
        giveWay(a, nearby, view.drive.room, dt);
      const moved = move(
        a,
        a.pass
          ? speed * dt
          : Math.min(left, speed * dt, stopAt, a.redGap ?? Infinity),
        net,
        p,
        allowed,
      );
      if (trip && (moved || stopAt < 0.01)) {
        trip.remaining = Math.max(
          0,
          trip.remaining - ((edge === a.edge ? a.s : edge.length) - before),
        );
        if (a.edge === trip.end) {
          trip.remaining = Math.max(0, trip.stop - a.s);
          if (trip.remaining < 0.01 && (trip.arrived || canAlight(a))) {
            trip.remaining = 0;
            trip.arrived = true;
            a.speed = 0;
            a.braking = true;
          }
        }
      }
      if (!moved) {
        if (a.motor) a.lateral = offset;
        a.speed = 0;
        a.braking = a.motor;
      }
      const resting =
        isAnimal(a.kind) &&
        a.edge.kind === 1 &&
        (a.alert ?? 0) < 0.1 &&
        animalPace(a.kind, a.life, a.seed) === 0;
      // A scheduled signal stop is neither a blocked itinerary nor a
      // substitute for arrival at the requested kerb.
      const held =
        a.visit?.stay === 0 ||
        (pedal !== undefined && pedal < 0) ||
        (a === passenger && Number.isFinite(a.redGap));
      a.waiting = !resting && !held && a.speed < 0.075 ? a.waiting + dt : 0;
      // An occupied kerb can prevent the last vehicle length of travel.
      // Keep the real stop position and never count a brake hold as arrival.
      if (
        a === passenger &&
        trip &&
        !trip.arrived &&
        a.waiting >= 3 &&
        trip.remaining <= 2.5 &&
        a.s >= 2 &&
        a.edge === trip.end &&
        canAlight(a)
      ) {
        trip.total -= trip.remaining;
        trip.remaining = 0;
        trip.stop = a.s;
        trip.arrived = true;
        a.speed = 0;
      }
      if (
        a.motor
          ? !Number.isFinite(a.redGap) &&
            a.waiting > 4 &&
            Math.round(a.waiting / dt) % 80 === 0
          : a.waiting >= 2.5 + (a.seed % 12) * 0.1
      ) {
        if (player && !a.motor && queued(a, player, nearby, dt)) continue;
        reconsider(a, net, p);
      }
    }
  }
  function advance(view: Frame, elapsed: number) {
    const car = view.drive?.car;
    if (car !== passenger) {
      if (passenger) {
        const i = active.indexOf(passenger);
        if (i !== -1) active.splice(i, 1);
      }
      passenger = car;
      if (car && !active.includes(car)) {
        for (let i = active.length - 1; i >= 0; i--)
          if (overlaps(car, active[i])) recycle(i);
        active.push(car);
      }
    }
    const reset =
      !plan ||
      replay !== view.replay ||
      (plan.density === 0) !== (view.density === 0);
    const tier = view.eco ? 2 : view.compact ? 1 : 0;
    if (
      !plan ||
      reset ||
      plan.profile !== view.profile ||
      plan.rain !== view.rain ||
      plan.season !== view.season ||
      plan.density !== view.density / 100 ||
      plan.minute !== Math.floor(view.ms / 60000)
    ) {
      const previous = plan;
      plan = schedule(view);
      if (previous && !reset) {
        turnover = 24;
        if (
          previous.school !== plan.school ||
          previous.dining !== plan.dining ||
          previous.rush !== plan.rush ||
          previous.rain !== plan.rain ||
          previous.shops !== plan.shops ||
          previous.phase !== plan.phase ||
          previous.free !== plan.free
        ) {
          for (const a of active) {
            if (
              a === passenger ||
              a.seated ||
              a.trip ||
              isAnimal(a.kind) ||
              a.id === view.drive?.id
            )
              continue;
            // Retire outdated shifts only outside the near view. A seeded
            // subset also changes over between two equally busy periods.
            a.offDuty ||=
              ((a.kind === "milk" || a.kind === "newspaper") &&
                plan.phase !== 1) ||
              (a.kind === "school" && !plan.school) ||
              (a.kind === "rain" && !plan.rain) ||
              (a.kind === "office" && plan.free) ||
              (previous.phase !== plan.phase &&
                (a.seed + plan.phase) % 3 === 0);
            a.goal = destination(plan, a.kind, a.edge.zone, a.seed + a.stops);
          }
        }
      }
    }
    const aerial =
      !view.drive && !view.walk && view.height > (overview ? 820 : 940);
    if (aerial) {
      if (!overview || reset) {
        while (active.length) recycle(active.length - 1);
        lastAnchor = undefined;
        overview = true;
        if (reset) {
          ticks = carry = generation = 0;
          replay = view.replay;
        }
      }
      carry += Math.min(0.2, Math.max(0, elapsed));
      const n = Math.floor(carry / dt);
      ticks += n;
      carry -= n * dt;
      const seconds = ticks * dt + carry;
      return {
        network: graph,
        actors: active,
        steps: 0,
        alpha: 0,
        seconds,
        plan,
        pool: pool.length,
        flow: flow(view, plan, seconds),
      };
    }
    const descending = overview;
    overview = false;
    const limit = seats.length ? seatCapacity(view, plan) : 0;
    const resized = quality !== tier || seatLimit !== limit;
    seatLimit = limit;
    quality = tier;
    if (reset) {
      ticks = carry = generation = 0;
      replay = view.replay;
      turnover = 0;
      lastAnchor = undefined;
      populate(view, plan, true, true);
    } else if (resized || descending) {
      // Refresh the outer population without recycling an occupied vehicle.
      populate(view, plan, false, true);
    } else if (
      lastAnchor &&
      distance(view, lastAnchor) > radius * 0.64 &&
      view.height <= 95
    ) {
      populate(view, plan, false, true);
    }
    const firstTick = ticks;
    carry += Math.max(0, Math.min(0.2, elapsed));
    while (carry >= dt - 1e-9) {
      step(view, plan);
      carry -= dt;
    }
    return {
      network: graph,
      actors: active,
      steps: ticks - firstTick,
      alpha: Math.max(0, carry / dt),
      seconds: ticks * dt + carry,
      plan,
      pool: active.length + pool.length,
    };
  }
  function blocks(from: Point, to: Point) {
    const proposed = playerBox(to);
    for (const a of active) {
      if (Math.abs(to.x - a.x) > 9 || Math.abs(to.y - a.y) > 9) continue;
      // Use the same footprint in both directions. A player who spawned
      // inside a body must still be able to move away from it.
      if (
        overlaps(a, proposed) &&
        (!overlaps(a, playerBox(from)) || clearance(to, a) < clearance(from, a))
      )
        return true;
    }
    return false;
  }
  // Derive the label from local paths so a passing jogger cannot change it.
  function district(view: Point) {
    let best = 42,
      name = "Local streets";
    const preference = [0, 4, 3, 5, 4, 4, 10];
    for (const id of net.nearby(view, 42)) {
      const e = net.edges[id];
      if (e.kind === 2) continue;
      const line = e.line;
      for (let i = 1; i < line.length; i++) {
        const [x, y] = line[i - 1],
          dx = line[i][0] - x,
          dy = line[i][1] - y;
        const fraction = Math.min(
          1,
          Math.max(
            0,
            ((view.x - x) * dx + (view.y - y) * dy) /
              Math.max(0.001, dx * dx + dy * dy),
          ),
        );
        const d =
          Math.hypot(view.x - x - fraction * dx, view.y - y - fraction * dy) -
          preference[e.zone];
        if (d < best) {
          name = zones[e.zone];
          best = d;
        }
      }
    }
    return name;
  }
  return { advance, blocks, district };
}
export function interpolate(a: Rider, alpha: number) {
  return {
    x: a.oldX + (a.x - a.oldX) * alpha,
    y: a.oldY + (a.y - a.oldY) * alpha,
    yaw: a.oldYaw + angle(a.yaw - a.oldYaw) * alpha,
  };
}
