import { driverLimits } from "./dynamics";
import { isAnimal } from "./animals";
import type { Point } from "./types";
import type { Rider } from "./routing";
import { at, grid, type Edge } from "./network";

type Box = Point & { yaw: number; length: number; width: number };
function separated(a: Box, b: Box, x: number, y: number) {
  const u = Math.cos(a.yaw),
    v = Math.sin(a.yaw);
  const c = Math.abs(Math.cos(b.yaw - a.yaw)),
    s = Math.abs(Math.sin(b.yaw - a.yaw));
  return (
    2 * Math.abs(x * u + y * v) > a.width + c * b.width + s * b.length + 0.07 ||
    2 * Math.abs(y * u - x * v) > a.length + s * b.width + c * b.length + 0.07
  );
}
export function overlaps(a: Box, b: Box) {
  const x = a.x - b.x,
    y = a.y - b.y;
  // Only pedestrians have approximately circular footprints. A small cat
  // can fit beside a person while still needing its full length ahead.
  if (
    a.width === 0.47 &&
    b.width === 0.47 &&
    a.length === 0.46 &&
    b.length === 0.46
  )
    return x * x + y * y < 0.46 ** 2;
  const reach = (a.length + b.length) * 0.5 + 0.86;
  if (Math.abs(x) > reach || Math.abs(y) > reach) return false;
  return !separated(a, b, x, y) && !separated(b, a, x, y);
}
export function space() {
  const bins = new Map<number, Rider[]>();
  const empty: Rider[][] = [];
  function clear() {
    for (const bin of bins.values()) {
      bin.length = 0;
      empty.push(bin);
    }
    bins.clear();
  }
  function insert(a: Rider) {
    const key = grid(a.x, a.y, 16);
    let bin = bins.get(key);
    if (!bin) {
      bin = empty.pop() ?? [];
      bins.set(key, bin);
    }
    bin.push(a);
  }
  function around(a: Point, items: Rider[]) {
    items.length = 0;
    const key = grid(a.x, a.y, 16);
    for (let j = -1; j <= 1; j++)
      for (let k = -1; k <= 1; k++) {
        const bin = bins.get(key + j * 16384 + k);
        if (bin) for (const b of bin) if (b !== a) items.push(b);
      }
    return items;
  }
  return { clear, insert, around };
}
export function playerBox(p: Point) {
  return { x: p.x, y: p.y, width: 0.61, length: 0.61, yaw: 0 };
}
export function clearance(p: Point, car: Box) {
  const x = p.x - car.x,
    y = p.y - car.y;
  const u = Math.cos(car.yaw),
    v = Math.sin(car.yaw);
  return Math.hypot(
    Math.max(0, Math.abs(x * u + y * v) - car.width / 2),
    Math.max(0, Math.abs(y * u - x * v) - car.length / 2),
  );
}
// Reserve both directions of a marked crossing. Project onto the stripe
// rather than extrapolating a walker's current heading while they turn at
// the kerb. A car already occupying the stripe has to leave before a new
// pedestrian can step into its lane. The final footprint test still applies.
function zebraSpeed(
  car: Rider,
  walker: Rider,
  driving: boolean,
  rain: boolean,
) {
  const onStripe = walker.edge.kind === 2;
  const edge = onStripe ? walker.edge : walker.target;
  if (edge?.kind !== 2) return;
  // Only commit to an arrival that is already moving to the kerb. A
  // stopped queue on the footway must not reserve a lane indefinitely.
  if (
    !onStripe &&
    (walker.pause ||
      walker.pass ||
      walker.exit ||
      walker.speed < 0.32 ||
      walker.edge.length - walker.s > Math.min(1.2, walker.speed * 0.65))
  )
    return;
  const first = edge.line[0],
    last = edge.line[edge.line.length - 1];
  const u = Math.cos(car.yaw),
    v = Math.sin(car.yaw);
  const dx = last[0] - first[0],
    dy = last[1] - first[1];
  const side = dx * u + dy * v;
  if (Math.abs(side) < 0.7 * edge.length) return;
  const f = ((car.x - first[0]) * u + (car.y - first[1]) * v) / side;
  if (f < 0 || f > 1) return;
  const forward =
    (first[1] + dy * f - car.y) * u - (first[0] + dx * f - car.x) * v;
  const front = forward - car.length * 0.5;
  if (front > 16 || forward < -0.5 * car.length - 1) return;
  const across =
    ((walker.x - car.x) * u + (walker.y - car.y) * v) * Math.sign(side);
  const lane = (car.width + walker.length) * 0.5 + 0.05;
  if (across > lane + 0.12) return Infinity;
  const brake = driverLimits(car.kind, rain).decel;
  const committed = front < 0.75 + car.speed ** 2 / (2 * brake);
  if (committed && across < -lane) {
    return driving ? Infinity : Math.max(0, (-lane - across - 0.32) / 0.55);
  }
  if (!driving) return Infinity;
  const gap = Math.max(0, front - 1.2);
  return Math.min(gap * 0.95, Math.sqrt(2 * brake * gap));
}

// A connecting footway shorter than a pedestrian cannot hold an opposing
// queue. Treat both directions as one space until the leading walker exits.
function reservedFootway(
  a: Rider,
  b: Rider,
  left: number,
  x: number,
  y: number,
) {
  if (
    b.edge.kind === 1 &&
    b.edge.length < b.length &&
    (b.x - x) ** 2 + (b.y - y) ** 2 < 1
  )
    return true;
  const other = b.target;
  if (
    other?.kind === 1 &&
    other.length < b.length &&
    (other.line[0][0] - x) ** 2 + (other.line[0][1] - y) ** 2 < b.length ** 2
  ) {
    const remaining = b.edge.length - b.s;
    return remaining < left || (remaining === left && b.id < a.id);
  }
  return (b.x - x) ** 2 + (b.y - y) ** 2 < 0.72 ** 2;
}

// Hold on the footway if another walker is stepping off the zebra or
// the far kerb is backed up. Their route endpoints may be shared even
// when the approach and departure headings differ by ninety degrees.
function kerbSpeed(a: Rider, others: Rider[], limit: number) {
  const crossing = a.target;
  if (a.motor || !crossing || a.edge.kind === 2 || a.edge.id < 0) return limit;
  const left = a.edge.length - a.s;
  if (left > 3) return limit;
  const [x, y] = crossing.line[0];
  const [u, v] = crossing.line[crossing.line.length - 1];
  for (const b of others) {
    if (b.motor) continue;
    const departing =
      b.edge.kind === 2 && (b.x - x) ** 2 + (b.y - y) ** 2 < 1.25 ** 2;
    const entering =
      crossing.kind === 2 &&
      b.edge.kind !== 2 &&
      (b.x - x) ** 2 + (b.y - y) ** 2 < 0.75 ** 2;
    const blocked =
      crossing.kind === 2 &&
      b.speed < 0.3 &&
      (b.x - u) ** 2 + (b.y - v) ** 2 < 1.2 ** 2;
    if (
      crossing.kind === 1 &&
      crossing.length < a.length &&
      reservedFootway(a, b, left, x, y)
    )
      return Math.min(limit, Math.max(0, (left - 1.2) * 2));
    if (departing || entering || blocked)
      return Math.min(limit, Math.max(0, (left - 0.95) * 2));
  }
  return limit;
}

// At closely spaced turns a straight projection can hit a stationary
// vehicle in the opposite lane even when the entire curve passes clear.
// Sample the remaining arc before allowing a cautious start.
function clearTurn(a: Rider, b: Rider) {
  if (a.target === b.target) return false;
  const steps = Math.max(1, Math.ceil((a.edge.length - a.s) / 0.5));
  for (let i = 1; i <= steps; i++) {
    const p = at(a.edge, a.s + ((a.edge.length - a.s) * i) / steps);
    if (
      overlaps(
        { x: p.x, y: p.y, yaw: p.yaw, width: a.width, length: a.length },
        b,
      )
    )
      return false;
  }
  return true;
}

// Keep the same shoulder when returning from a pass as in ordinary traffic.
export function footOffset(a: Rider, edge: Edge) {
  if (a.visit && edge === a.edge && edge.kind === 1)
    return Math.min(0.64, Math.max(0, (edge.width - a.width) * 0.5 - 0.05));
  if (a.abreast && edge === a.edge && edge.width >= 1.72) return -0.39;
  const offset = edge.kind === 3 || edge.width < 1.18 ? 0.09 : 0.272;
  return Math.min(offset, Math.max(0, (edge.width - a.width) / 2 - 0.035));
}

// Reserve reaction travel before braking. Compare stopping positions
// using each vehicle's deceleration, including wet roads and heavy loads.
export function followingSpeed(
  a: Rider,
  leader: Rider,
  gap: number,
  rain: boolean,
) {
  const b = driverLimits(a.kind, rain).decel * 0.78;
  const tau =
    (a.length > 5 ? 1.55 : a.width < 1 ? 0.85 : 1.15) +
    (a.seed % 23) * 0.01 +
    (rain ? 0.35 : 0);
  const available =
    gap + leader.speed ** 2 / (2 * driverLimits(leader.kind, rain).decel);
  return Math.sqrt((b * tau) ** 2 + 2 * b * available) - b * tau;
}

// Relative heading distinguishes a lead vehicle from a crossing or merging actor.
export function safeSpeed(
  a: Rider,
  others: Rider[],
  player: Point | undefined,
  limit: number,
  rain: boolean,
  dt: number,
) {
  a.yieldingTo = undefined;
  let zebraLimit = Infinity;
  const escaping = !a.motor && a.escapeUntil > a.s;
  const facing = escaping ? at(a.edge, a.s).yaw : a.yaw;
  const u = Math.cos(facing),
    v = Math.sin(facing);
  function yieldTo(b: Point, other?: Rider) {
    if (other && other.motor !== a.motor) {
      const speed = a.motor
        ? zebraSpeed(a, other, true, rain)
        : zebraSpeed(other, a, false, rain);
      if (speed !== undefined) {
        if (a.motor && speed < limit) {
          zebraLimit = speed;
          a.yieldingTo = other.id;
        }
        limit = Math.min(limit, speed);
        return;
      }
    }
    const x = b.x - a.x,
      y = b.y - a.y;
    const ahead = y * u - x * v;
    if (ahead < 0 || ahead > (a.motor ? 16 : 3)) return;
    const side = x * u + y * v;
    const delta = (other?.yaw ?? facing) - facing;
    const c = Math.cos(delta),
      s = Math.sin(delta);
    const along = other?.length ?? 0.62,
      across = other?.width ?? 0.62;
    const width = (a.width + Math.abs(c) * across + Math.abs(s) * along) / 2;
    const length = (a.length + Math.abs(c) * along + Math.abs(s) * across) / 2;
    const gap = ahead - length;
    const approach = other ? other.speed * s : 0;
    const conflict = Math.abs(side) < width + 0.1;
    if (
      !conflict &&
      (!a.motor ||
        !other ||
        Math.abs(
          side -
            approach * Math.min(1.5, Math.max(0.1, gap / Math.max(2, a.speed))),
        ) >
          width + 0.16)
    )
      return;
    if (!a.motor && other && !other.motor) {
      if ((escaping && other.speed < 0.2) || c < 0.6 || Math.abs(side) > 0.445)
        return;
    }
    if (!a.motor && other?.motor && other.speed < 0.45) return;
    if (a.motor && other?.motor && c < -0.8 && Math.abs(side) > width + 0.04)
      return;
    // A shallow merge can put the waiting bonnet inside the winner's
    // projected buffer. Keep checking actual footprints at every step.
    if (
      a.motor &&
      a.committed &&
      other?.motor &&
      !other.committed &&
      other.waiting > 0.5 &&
      other.edge !== a.edge &&
      a.target &&
      a.target === other.target
    ) {
      limit = Math.min(limit, 1.05);
      return;
    }
    // The driver already in a curved connector owns its exit. A straight
    // braking envelope can hit a waiting car in the next approach even as
    // the turn takes us away from it. Creep, retaining the swept stop check.
    if (
      a.motor &&
      a.edge.id < 0 &&
      other?.motor &&
      other.waiting > 0.5 &&
      other.edge !== a.target &&
      (other.edge.id >= 0 || clearTurn(a, other))
    ) {
      limit = Math.min(limit, 1.1);
      return;
    }
    const front = other && c > 0.82 ? other.speed * c : 0;
    const playerAhead =
      !a.motor && !other && a.edge.kind === 1 && !isAnimal(a.kind);
    // A player beyond a right-angle bend can be in front of the walker
    // while remaining clear of both the corner and the turn's exit.
    if (
      playerAhead &&
      ahead > a.edge.length - a.s + 1 &&
      a.target?.kind === 1 &&
      a.link &&
      a.link.length <= 0.02
    ) {
      const out = at(a.target, 0);
      if (
        Math.abs(
          (b.x - out.x) * Math.cos(out.yaw) + (b.y - out.y) * Math.sin(out.yaw),
        ) > 1
      )
        return;
    }
    const buffer = a.motor
      ? other?.motor
        ? 0.68
        : 1.05
      : playerAhead
        ? 0.61
        : 0.115;
    const stop = Math.max(0, gap - buffer);
    if (playerAhead && stop < 0.09) limit = 0;
    const brake = a.motor ? driverLimits(a.kind, rain).decel * 0.78 : 3;
    if (
      a.motor &&
      other?.motor &&
      c > 0.9 &&
      conflict &&
      a.edge === other.edge
    ) {
      limit = Math.min(limit, followingSpeed(a, other, stop, rain));
    }
    const follow = front + stop / (a.motor ? 1.25 : 0.65);
    limit = Math.min(
      limit,
      follow,
      Math.sqrt(front * front + 2 * brake * stop),
    );
    if (stop === 0 && conflict) limit = Math.min(limit, front);
  }
  limit = kerbSpeed(a, others, limit);
  if (player && !a.pass) yieldTo(player);
  for (const b of others) yieldTo(b, b);
  if (limit < zebraLimit) a.yieldingTo = undefined;
  if (!a.motor && !escaping && !a.pass) {
    let shoulder = footOffset(a, a.edge);
    if (
      !a.visit &&
      a.edge.kind === 1 &&
      a.edge.width >= 1.2 &&
      !isAnimal(a.kind) &&
      a.edge.length - a.s > 1.4
    ) {
      // Step around a waiting walker only on their own clear footway.
      // Opposing traffic keeps priority. move() checks the actual step.
      let obstacle = false,
        opposed = false;
      for (const b of others) {
        const dx = b.x - a.x,
          dy = b.y - a.y;
        if (dx * dx + dy * dy > 16) continue;
        if (
          b.edge === a.edge &&
          b.visit?.stay === 0 &&
          b.s - a.s > -0.8 &&
          b.s - a.s < 2.8
        )
          obstacle = true;
        else if (
          !b.motor &&
          Math.cos(b.yaw - a.yaw) < -0.6 &&
          Math.abs(dx * u + dy * v) < 1.25
        )
          opposed = true;
      }
      if (obstacle && !opposed)
        shoulder = -Math.min(0.38, (a.edge.width - a.width) * 0.5 - 0.04);
    }
    a.lateral += Math.max(
      -dt * 0.86,
      Math.min(dt * 0.86, (shoulder - a.lateral) * (1 - Math.exp(-dt * 6))),
    );
  }
  return limit;
}
