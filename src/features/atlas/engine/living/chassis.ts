import { driverLimits, spring } from "./dynamics";
import { axles, riderLayout } from "./fleet-style";
import type { Actor } from "./types";

export type ChassisPose = ReturnType<typeof axles> & {
  z: number;
  pitch: number;
  bank: number;
  heave: number;
  cg: number;
  rider: ReturnType<typeof riderLayout>;
  headYaw: number;
  dive: number;
  sway: number;
  // FL, FR, RL, RR. A central wheel occupies both entries for its axle.
  steer: number[];
  spin: number[];
  lift: number[];
};

type Floor = (x: number, y: number) => number;

function limit(x: number, cap: number) {
  return Math.max(-cap, Math.min(cap, x));
}

// Fit the support plane through the two axle midpoints. The residual on
// a non-planar road belongs to the individual wheels, not the rigid body.
function ground(p: ChassisPose, a: Actor, floor: Floor) {
  const c = Math.cos(a.yaw),
    s = Math.sin(a.yaw);
  function sample(x: number, y: number) {
    return floor(a.x + c * x - s * y, a.y + s * x + c * y);
  }
  const { front, rear, track, singleFront } = p;
  const fl = sample(singleFront ? 0 : -track, front);
  const fr = singleFront ? fl : sample(track, front);
  const rl = sample(-track, rear);
  const rr = track ? sample(track, rear) : rl;
  const fore = (fl + fr) * 0.5;
  const aft = (rl + rr) * 0.5;
  const grade = (fore - aft) / (front - rear);
  const cross = track
    ? (singleFront ? rr - rl : (fr - fl + rr - rl) * 0.5) / (2 * track)
    : 0;
  p.z = aft - grade * rear;
  p.pitch = Math.atan(grade);
  p.bank = -Math.atan(cross * Math.cos(p.pitch));
  const twist = fr - fl - rr + rl;
  if (Math.abs(twist) + Math.abs(grade) + Math.abs(cross) < 0.000001) {
    p.lift.fill(0);
    return;
  }
  // Reproject rotated contact patches onto the road along local Z. Its
  // component along the plane normal converts vertical error to strut travel.
  const cp = Math.cos(p.pitch),
    sp = Math.sin(p.pitch);
  const cb = Math.cos(p.bank),
    sb = Math.sin(p.bank);
  const normal = cp * cb + grade * sp * cb - cross * sb;
  for (let i = 0; i < 4; i++) {
    if ((i === 1 && singleFront) || (i === 3 && !track)) {
      p.lift[i] = p.lift[i - 1];
      continue;
    }
    const x = i === 0 && singleFront ? 0 : i % 2 ? track : -track,
      y = i < 2 ? front : rear;
    const u = cb * x,
      v = cp * y + sp * sb * x,
      z = p.z + sp * y - cp * sb * x;
    const dz = (sample(u, v) - z) / normal;
    p.lift[i] =
      Math.abs(dz) < 1e-8
        ? 0
        : dz +
          (sample(u + sb * dz, v - sp * cb * dz) - z - cp * cb * dz) / normal;
  }
}

// The inner lip of each wheel arch is a physical travel limit. Ease into
// the final 4 mm, sharing the correction between body lift and the angle
// about the far side. Supporting the body never moves the tyres.
function bumpStops(p: ChassisPose) {
  const passenger = p.radius === 0.301 || p.radius === 0.34;
  const travel = passenger ? 0.012 : p.radius === 0.215 ? 0.023 : 0.02;
  const angular =
    Math.max(p.front, -p.rear) * Math.abs(p.dive) + p.track * Math.abs(p.sway);
  const lift = Math.max(p.lift[0], p.lift[1], p.lift[2], p.lift[3]);
  const compression = angular + lift - p.heave;
  const cushion = 0.004;
  const depth = compression - (travel - cushion);
  if (depth <= 0) return;
  const excess = depth - cushion * Math.tanh(depth / cushion);
  const correction = Math.min(0.5, excess / (2 * Math.max(angular, 1e-6)));
  p.dive *= 1 - correction;
  p.sway *= 1 - correction;
  p.heave += excess - angular * correction;
}

// Support of a revolved tyre along the road normal. Banking transfers
// the contact from tread centre to shoulder. Steering rotates that normal
// into the wheel plane. Both corrections are in local strut space.
function shoulder(p: ChassisPose, steer: number) {
  if (!p.rider) return 0;
  const slope = Math.abs(Math.tan(p.bank));
  const span = slope * Math.cos(steer) * p.rider.width;
  const r = p.radius * Math.hypot(1, slope * Math.sin(steer));
  if (!p.rider.rounded) return r + 0.48 * span - p.radius;
  return Math.max(r, 0.977 * r + 0.32 * span, 0.86 * r + 0.5 * span) - p.radius;
}

function suspension() {
  const vertical = spring(),
    pitch = spring(),
    roll = spring();
  return (
    p: ChassisPose,
    dt: number,
    roadSpeed: number,
    forward: number,
    side: number,
    a: Actor,
  ) => {
    const bike = p.track === 0;
    const { omega, cg, damping } = driverLimits(a.kind, false);
    p.cg = cg;
    // Approximate load moments against the front and rear spring rates.
    const transfer = cg / (omega * omega);
    const dive = limit(
      (forward * transfer) / (-p.front * p.rear),
      0.04 / p.front,
    );
    const lean = bike
      ? -Math.atan(side / 9.81)
      : (0.64 * side * transfer) / (p.track * p.track);
    const bank = p.bank + limit(lean, bike ? 0.48 : 0.043);
    p.heave = limit(vertical(0, dt, omega, damping, roadSpeed), 0.048);
    p.dive = limit(
      pitch(p.pitch + dive, dt, omega * 1.1, damping) - p.pitch,
      0.048 / p.front,
    );
    const sprung = roll(bank, dt, omega * (bike ? 1 : 1.18), damping);
    p.sway = bike ? 0 : limit(sprung - p.bank, 0.055);
    if (!bike) {
      bumpStops(p);
      return;
    }
    p.bank = sprung;
    // At speed the fork first points against the intended lean. As the
    // rider's balance catches up the angular error returns to zero.
    const gain = Math.min(1, Math.max(0, (a.speed - 2.6) / 2.2));
    const steer = p.steer[0] + gain * limit((bank - sprung) * 0.88, 0.095);
    p.steer[1] = p.steer[0] = limit(steer, 0.82);
    const front = shoulder(p, p.steer[0]),
      rear = shoulder(p, 0);
    p.lift[0] += front;
    p.lift[1] += front;
    p.lift[2] += rear;
    p.lift[3] += rear;
    p.heave += (front + rear) * 0.5;
    bumpStops(p);
    const gaze = limit(a.turn * 0.25 - 0.4 * bank, 0.49);
    p.headYaw += (gaze - p.headYaw) * -Math.expm1(-dt * 7);
  };
}

function rolling(
  p: ChassisPose,
  distance: number,
  turn: number,
  curve: number,
  dt: number,
) {
  // At full lock the *inside* wheel determines minimum turning radius.
  // The navigation point is ahead of the rear axle, on a wider circle.
  const base = p.front - p.rear;
  const lock = p.singleFront ? 0.82 : 0.73;
  const minimum = base / Math.tan(lock) + (p.singleFront ? 0 : p.track);
  const swept = limit(turn, distance / Math.hypot(minimum, p.rear));
  const arc = Math.sqrt(distance ** 2 - (p.rear * swept) ** 2);
  // Filter the rack command to soften sharp graph vertices, but integrate
  // the actual wheel arcs directly so the filter cannot lose tyre travel.
  const steering = curve + (swept / arc - curve) * -Math.expm1(-dt * 14);
  for (let i = 0; i < 4; i++) {
    const x = i < 2 && p.singleFront ? 0 : i % 2 ? p.track : -p.track;
    const ahead = i < 2 ? base : 0;
    p.steer[i] = Math.atan2(ahead * steering, 1 + x * steering);
    p.spin[i] -= Math.hypot(arc + x * swept, ahead * swept) / p.radius;
  }
  return steering;
}

// One solver per model slot. Returned arrays are reused on the next call.
export function chassis() {
  const p: ChassisPose = {
    ...axles("taxi"),
    z: 0,
    pitch: 0,
    bank: 0,
    heave: 0,
    cg: 0,
    headYaw: 0,
    rider: undefined,
    dive: 0,
    sway: 0,
    steer: [0, 0, 0, 0],
    spin: [0, 0, 0, 0],
    lift: [0, 0, 0, 0],
  };
  const suspend = suspension();
  let owner = -1,
    kind = "",
    seed = 0,
    last = -1,
    speed = 0,
    travel = 0,
    yaw = 0,
    curve = 0,
    acceleration = 0;
  return (a: Actor, seconds: number, floor: Floor): ChassisPose => {
    const dt = seconds - last;
    const distance = a.travel - travel;
    const reset =
      a.id !== owner ||
      a.seed !== seed ||
      a.kind !== kind ||
      dt < 0 ||
      dt > 0.25 ||
      distance < 0 ||
      distance > dt * 30 + 0.25;
    if (!reset && !dt) return p;
    if (kind !== a.kind) {
      Object.assign(p, axles(a.kind));
      p.rider = riderLayout(a.kind);
    }
    const z = p.z;
    ground(p, a, floor);
    if (reset) {
      p.spin.fill(-a.travel / p.radius);
      p.steer.fill(0);
      p.headYaw = 0;
      curve = acceleration = 0;
    } else {
      if (distance > 0.00001) {
        const change = a.yaw - yaw;
        const angle = Math.atan2(Math.sin(change), Math.cos(change));
        curve = rolling(p, distance / Math.cos(p.pitch), angle, curve, dt);
      }
      acceleration +=
        ((a.speed - speed) / dt - acceleration) * -Math.expm1(-dt * 12);
    }
    suspend(
      p,
      reset ? 0 : dt,
      reset ? a.speed * Math.tan(p.pitch) : (p.z - z) / dt,
      limit(acceleration, 6),
      limit(curve * a.speed * a.speed, 6),
      a,
    );
    owner = a.id;
    seed = a.seed;
    kind = a.kind;
    last = seconds;
    speed = a.speed;
    travel = a.travel;
    yaw = a.yaw;
    return p;
  };
}
