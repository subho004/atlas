import { destinationExit, kerbExit } from "./kerb-exit";
import { inDistrict, inCoverage } from "../../coverage";
import { itinerary } from "../living/city-drive";
import { distance } from "../living/network";
import { audible } from "../../missions/sound";
import { passengerRoute } from "./destination";
import type { Network } from "../living/network";
import { emit } from "../../missions/events";
import { passengerCars, isAuto } from "../living/fleet-style";
import type { Rider } from "../living/routing";
import { interpolate } from "../living/simulation";
import { clearance, overlaps, playerBox } from "../living/spacing";
import { wrap, type Pose } from "./pose";
import type { Point } from "./obstacles";

import type { Source, Ride, Streets, RegionalAccess } from "./passenger-access";
import { dropOff, pickup } from "./passenger-access";
export { vehicleCamera } from "./passenger-access";
export type { Ride } from "./passenger-access";
type Traffic = { network?: Network; actors: Rider[]; alpha: number };
const rad = Math.PI / 180;

// Ordinary passengers follow a serial local to a single graph. A city trip
// reserves its rider outside the local pool across graph changes.
export function createRide(
  streets: Streets,
  onFoot: () => Pose | undefined,
  move: (pose: Pose) => void,
  changed?: (ride: Ride) => void,
  regional?: RegionalAccess,
) {
  let finalPin: (Point & { name: string }) | undefined;
  function dismiss() {
    finalPin = undefined;
    changed?.(snapshot());
  }
  let pinned: Rider | undefined;
  let detached = false;
  let notice: string | undefined;
  let pending: AbortController | undefined;
  function abort() {
    pending?.abort();
    pending = undefined;
  }
  const roads = () => regional?.streets() ?? streets;
  let traffic: Traffic | undefined;
  let source: Source | undefined;
  let origin: Pose | undefined;
  let heading = 0,
    bodyHeading = 0;
  let held = false;
  let braking = false;
  let choosing = false;
  const route = passengerRoute((x, y, yaw) => !!kerbExit(streets, x, y, yaw));
  function passenger() {
    if (detached || !origin || !source) return;
    return (
      pinned ?? traffic?.actors.find((a) => a.id === source?.id && !a.exit)
    );
  }
  function routeTo(x: number, y: number, name: string) {
    const car = passenger();
    if (!car) return "This ride has ended.";
    if (!inCoverage(x, y)) return "Choose a stop inside the Bengaluru map.";
    if (
      !pinned &&
      traffic?.network &&
      inDistrict(car.x, car.y) &&
      inDistrict(x, y)
    ) {
      const error = route.choose(traffic.network, car, x, y, name);
      if (!error || !regional || vehicle !== "auto") return error;
    }
    if (!regional || vehicle !== "auto")
      return "Choose an auto for Bengaluru trips.";
    return plan(car, x, y, name);
  }
  async function plan(car: Rider, x: number, y: number, name: string) {
    abort();
    const request = (pending = new AbortController());
    try {
      const { cityRoute } = await import("../living/city-route");
      const points = await cityRoute(
        { x: car.x, y: car.y, heading: -car.yaw / rad },
        { x, y },
        request.signal,
        regional
          ? (pin) => destinationExit(regional, pin, request.signal)
          : undefined,
      );
      if (request.signal.aborted || passenger() !== car)
        return "Ride changed. Choose a stop again.";
      if (!points?.length)
        return "No clear roadside exit near this pin. Choose another stop.";
      if (distance(car, points[0]) > 6)
        return "This lane is disconnected. Hail an auto near a main road.";
      const trip = itinerary(car, points, { x, y });
      if (!trip) return "Choose a stop farther away.";
      pinned = car;
      source = { x: car.x, y: car.y, id: car.id };
      notice = undefined;
      route.set(trip, x, y, name);
    } catch {
      return "Could not load the Bengaluru roads. Try again.";
    } finally {
      if (pending === request) pending = undefined;
    }
  }
  function cancelRoute() {
    abort();
    route.cancel(passenger(), true);
  }
  let vehicle: "auto" | "car" = "car";
  let odometer = 0,
    metres = 0;

  function nearest(position: Point, autoOnly = false) {
    let best: Rider | undefined;
    let range = 24 ** 2;
    for (const a of traffic?.actors ?? []) {
      if (
        !a.motor ||
        (autoOnly && !isAuto(a.kind)) ||
        a.exit ||
        !a.target ||
        (!passengerCars.has(a.kind) && !isAuto(a.kind))
      )
        continue;
      const d = (a.x - position.x) ** 2 + (a.y - position.y) ** 2;
      if (d >= range) continue;
      range = d;
      best = a;
    }
    return best;
  }
  function track(car: Rider, dt?: number) {
    const { x, y, yaw } = interpolate(car, traffic?.alpha ?? 1);
    source = { x, y, id: car.id };
    if (!origin) return;
    route.update(car);
    const distance = Math.floor(car.travel - odometer);
    if (distance > metres) {
      metres = distance;
      if (audible()) emit("driving", { value: "music" });
      emit("rideDistance", { value: vehicle, amount: metres });
    }
    const target = -yaw / rad;
    bodyHeading = target;
    const turn = wrap(target - heading + 180) - 180;
    heading = wrap(
      dt === undefined ? target : heading - turn * Math.expm1(-9 * dt),
    );
    move({ x, y, heading, pitch: 0, altitude: 1.7 });
  }
  function enter(autoOnly = false) {
    const position = onFoot();
    if (origin || !position) return;
    const car = nearest(position, autoOnly);
    if (!car) return;
    board(position, car);
  }
  async function hail() {
    const position = onFoot();
    if (!regional || !position || origin)
      return "Walk to a street to hail an auto.";
    abort();
    const request = (pending = new AbortController());
    try {
      const car = await pickup(
        position,
        request.signal,
        regional,
        () => traffic?.actors,
      );
      const now = onFoot();
      if (request.signal.aborted || !now || origin) return "Ride changed.";
      if (!car || distance(now, car) > 32)
        return "Move closer to a clear, connected street and try again.";
      pinned = car;
      board(now, car);
    } finally {
      if (pending === request) pending = undefined;
    }
  }
  function board(position: Pose, car: Rider) {
    abort();
    notice = undefined;
    detached = false;
    finalPin = undefined;
    origin = { ...position };
    odometer = car.travel;
    metres = 0;
    vehicle = isAuto(car.kind) ? "auto" : "car";
    track(car);
    emit("board", { value: vehicle });
    changed?.(snapshot());
  }
  function occupied(point: Point, except?: Rider) {
    const footprint = playerBox(point);
    return (
      traffic?.actors.some((a) => a !== except && overlaps(a, footprint)) ??
      false
    );
  }
  const sample = { x: 0, y: 0 };
  function cameraBlocked(x: number, y: number, radius: number) {
    if (roads().obstructed(x, y, radius)) return true;
    // A bus can follow close enough for its front to fill the entire lens.
    sample.x = x;
    sample.y = y;
    for (const a of traffic?.actors ?? []) {
      if (
        a.length > 5 &&
        Math.abs(a.x - x) < 8 &&
        Math.abs(a.y - y) < 8 &&
        clearance(sample, a) < radius + 0.35
      )
        return true;
    }
    return false;
  }
  function canAlight(a: Rider) {
    const area = regional ? regional.at(a) : streets;
    return !!area && !!kerbExit(area, a.x, a.y, a.yaw, (p) => occupied(p, a));
  }
  function exit() {
    leave(false);
  }
  function leave(interrupted: boolean) {
    if (!origin || !source) return;
    const car = passenger();
    const landing = dropOff(
      source,
      origin,
      roads(),
      regional,
      car?.trip?.arrived ? (p) => occupied(p, car) : occupied,
      car?.trip?.arrived ? car.yaw : undefined,
    );
    if (!landing) {
      notice = "No clear exit here. Try again farther along the road.";
      return;
    }
    const stop = route.current();
    if (!interrupted && stop?.arrived) {
      finalPin = { x: stop.x, y: stop.y, name: stop.name };
    }
    abort();
    route.cancel(passenger());
    notice = undefined;
    pinned = undefined;
    detached = false;
    origin = undefined;
    held = braking = false;
    move({ x: landing.x, y: landing.y, heading, pitch: 0, altitude: 1.7 });
    if (!interrupted && metres >= 25)
      emit("journey", { value: vehicle, amount: metres });
    emit("exit", { value: interrupted ? "interrupted" : vehicle });
    changed?.(snapshot());
  }
  function brake(pressed: boolean) {
    held = !!origin && pressed;
  }
  function release() {
    if (origin || !source) return;
    source = undefined;
    changed?.(snapshot());
  }
  function cancel() {
    finalPin = undefined;
    if (origin) emit("exit", { value: "interrupted" });
    abort();
    route.cancel(passenger());
    notice = undefined;
    pinned = undefined;
    detached = false;
    traffic = undefined;
    origin = undefined;
    held = braking = false;
    release();
  }
  function observe(frame: Traffic, dt: number) {
    const swapped = traffic && frame.network !== traffic.network;
    traffic = frame;
    if ((swapped || detached) && source && !pinned) {
      detached = true;
      leave(true);
      release();
      return;
    }
    if (!source) return;
    const car = pinned ?? frame.actors.find((a) => a.id === source?.id);
    if (!car || car.exit) {
      detached = true;
      leave(true);
      release();
    } else track(car, dt);
  }
  const enterAuto = () => enter(true),
    enterNearest = () => enter();
  function snapshot(): Ride {
    const position = !origin && onFoot();
    const nearby = position && nearest(position);
    let finalWalk: Ride["finalWalk"];
    if (position && finalPin) {
      const dx = finalPin.x - position.x,
        dy = finalPin.y - position.y;
      const metres = Math.hypot(dx, dy);
      if (metres <= 5) finalPin = undefined;
      else
        finalWalk = {
          name: finalPin.name,
          bearing: wrap(Math.atan2(dx, dy) / rad),
          metres,
          dismiss,
        };
    }
    const car = passenger();
    const options =
      car && !pinned && traffic?.network && choosing
        ? route.stops(traffic.network, car)
        : undefined;
    const canHail = !!(regional && position && !nearest(position, true));
    return {
      hail: canHail,
      finalWalk,
      notice:
        notice ??
        (car?.trip && !car.trip.arrived && car.waiting > 7
          ? "Route blocked. Choose another stop or exit."
          : undefined),
      available: !!nearby,
      vehicle: origin
        ? vehicle
        : nearby
          ? isAuto(nearby.kind)
            ? "auto"
            : "car"
          : undefined,
      enterAuto: canHail
        ? hail
        : position && nearby && !isAuto(nearby.kind) && nearest(position, true)
          ? enterAuto
          : undefined,
      destination: route.current(),
      routeTo,
      cancelRoute,
      options,
      suggested: options?.[0],
      riding: !!origin,
      source,
      enter: enterNearest,
      exit,
      brake,
      release,
    };
  }
  return {
    selecting: (open: boolean) => {
      if (choosing && !open && origin) abort();
      choosing = open;
    },
    cameraBlocked,
    brake,
    observe,
    cancel,
    snapshot,
    riding: () => !!origin,
    drive(forward: number) {
      if (!origin || !source) return;
      const pressed = held || forward < 0;
      if (braking !== pressed) {
        braking = pressed;
        emit("driving", { value: pressed ? "brake" : "release" });
      }
      return {
        id: detached ? -2 : source.id,
        seatHeading: !detached && vehicle === "auto" ? bodyHeading : undefined,
        car: pinned,
        ready: regional?.ready,
        canAlight,
        room: regional?.room,
        pedal: held || choosing || pending ? -1 : Math.min(1, forward),
      };
    },
  };
}
