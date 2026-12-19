import { emit } from "../../missions/events";
import { passengerCars, isAuto } from "../living/fleet-style";
import type { Rider } from "../living/routing";
import { interpolate } from "../living/simulation";
import { clearance, overlaps, playerBox } from "../living/spacing";
import { wrap, type Pose } from "./pose";
import type { Point, indexObstacles } from "./obstacles";

type Source = Point & { id: number };
export type Ride = {
  available: boolean;
  riding: boolean;
  source?: Source;
  enter: () => void;
  exit: () => void;
  brake: (held: boolean) => void;
  release: () => void;
};
type Streets = ReturnType<typeof indexObstacles>;
type Traffic = { actors: Rider[]; alpha: number };
const rad = Math.PI / 180;

// Keep only the actor's serial between simulation updates. The same pooled
// object can become a different vehicle (or a pedestrian) on a clock reset.
export function createRide(
  streets: Streets,
  onFoot: () => Pose | undefined,
  move: (pose: Pose) => void,
  changed?: (ride: Ride) => void,
) {
  let traffic: Traffic | undefined;
  let source: Source | undefined;
  let origin: Pose | undefined;
  let heading = 0;
  let held = false;
  let vehicle: "auto" | "car" = "car";
  let odometer = 0,
    metres = 0;

  function nearest(position: Point) {
    let best: Rider | undefined;
    let range = 24 ** 2;
    for (const a of traffic?.actors ?? []) {
      if (
        !a.motor ||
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
    const distance = Math.floor(car.travel - odometer);
    if (distance > metres) {
      metres = distance;
      emit("rideDistance", { value: vehicle, amount: metres });
    }
    const target = -yaw / rad;
    const turn = wrap(target - heading + 180) - 180;
    heading = wrap(
      dt === undefined ? target : heading - turn * Math.expm1(-9 * dt),
    );
    move({ x, y, heading, pitch: 0, altitude: 1.7 });
  }
  function enter() {
    const position = onFoot();
    if (origin || !position) return;
    const car = nearest(position);
    if (!car) return;
    origin = { ...position };
    odometer = car.travel;
    metres = 0;
    vehicle = isAuto(car.kind) ? "auto" : "car";
    track(car);
    emit("board", { value: vehicle });
    changed?.(snapshot());
  }
  function occupied(point: Point) {
    const footprint = playerBox(point);
    return traffic?.actors.some((a) => overlaps(a, footprint)) ?? false;
  }
  const sample = { x: 0, y: 0 };
  function cameraBlocked(x: number, y: number, radius: number) {
    if (streets.obstructed(x, y, radius)) return true;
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
  function exit() {
    leave(false);
  }
  function leave(interrupted: boolean) {
    if (!origin || !source) return;
    let landing: Point;
    try {
      landing = streets.spawn(source.x, source.y, occupied);
    } catch {
      // A closed-off road can have no accessible verge in the search area.
      landing = origin;
      interrupted = true;
    }
    origin = undefined;
    held = false;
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
    if (origin) emit("exit", { value: "interrupted" });
    traffic = undefined;
    origin = undefined;
    held = false;
    release();
  }
  function observe(frame: Traffic, dt: number) {
    traffic = frame;
    if (!source) return;
    const car = frame.actors.find((a) => a.id === source?.id);
    if (!car || car.exit) {
      leave(true);
      release();
    } else track(car, dt);
  }
  function snapshot(): Ride {
    const position = !origin && onFoot();
    return {
      available: !!position && !!nearest(position),
      riding: !!origin,
      source,
      enter,
      exit,
      brake,
      release,
    };
  }
  return {
    cameraBlocked,
    brake,
    observe,
    cancel,
    snapshot,
    riding: () => !!origin,
    drive: (forward: number) =>
      origin && source
        ? { id: source.id, pedal: held ? -1 : Math.min(1, forward) }
        : undefined,
  };
}

// Retract before walls and fixtures. A roof view keeps the lens clear of
// even a tall rickshaw canopy when a chase camera would intersect a wall.
export function vehicleCamera(
  p: Point & { feetZ: number; heading: number; orbit: number },
  chase: boolean,
  occupied: (x: number, y: number, margin: number) => boolean,
) {
  const heading = wrap(p.heading + p.orbit);
  const dx = Math.sin(heading * rad),
    dy = Math.cos(heading * rad);
  let range = 0;
  if (chase) {
    for (let r = 0.4; r <= 7.3; r += 0.4) {
      if (occupied(p.x - dx * r, p.y - dy * r, 0.25)) break;
      if (r > 3.2) range = r;
    }
  }
  return {
    x: p.x - dx * range,
    y: p.y - dy * range,
    z: p.feetZ + 2.08 + range * 0.25,
    heading,
    pitch: range ? -14 : -6,
  };
}
