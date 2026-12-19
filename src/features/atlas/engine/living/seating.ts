import { distance, type Edge, type Network } from "./network";
import { spawn } from "./population";
import type { Rider } from "./routing";
import { hash, random, type Plan } from "./schedule";
import { overlaps, playerBox } from "./spacing";
import type { Frame } from "./types";

// The fixture compiler exports a half-axis along the planks. Its positive
// local Y points to the backrest. The occupied footprint includes shins.
export function benches(fixtures: readonly number[][]) {
  const seats: Edge[] = [];
  for (let i = 0; i < fixtures.length; i++) {
    const [x, y, dx, dy, depth, height] = fixtures[i];
    if (height !== 0.92 || depth !== 0.26) continue;
    const r = Math.hypot(dx, dy);
    if (Math.abs(r - 0.94) > 0.002) continue;
    const u = dy / r,
      v = -dx / r;
    seats.push({
      id: -2 - i,
      zone: 4,
      kind: 1,
      width: 1.88,
      airport: 0,
      length: 1,
      line: [
        [x, y],
        [x + u, y + v],
      ],
      ends: [0, 1],
      next: [],
    });
  }
  return seats;
}

export function seatCapacity(view: Frame, plan: Plan) {
  if (
    view.rain ||
    view.height > 40 ||
    !view.density ||
    plan.hour < 5.5 ||
    plan.hour >= 21.5
  )
    return 0;
  return view.eco ? 2 : view.compact ? 4 : 8;
}

export function occupy(
  seats: Edge[],
  view: Frame,
  plan: Plan,
  actors: Rider[],
  pool: Rider[],
  next: () => number,
  net: Network,
) {
  let space = seatCapacity(view, plan);
  for (const a of actors) if (a.seated) space--;
  const player = playerBox(view);
  const demand =
    plan.phase === 1 || plan.phase === 4 || plan.free ? 0.69 : 0.31;
  if (space <= 0) return;
  const squared = (e: Edge) =>
    (e.line[0][0] - view.x) ** 2 + (e.line[0][1] - view.y) ** 2;
  const local = seats
    .filter((e) => squared(e) <= 63 ** 2)
    .sort((a, b) => squared(a) - squared(b));
  for (const edge of local) {
    if (space <= 0) break;
    const lane = hash(edge.id + plan.salt);
    if (
      random(lane) >= demand * plan.density ||
      actors.some((a) => a.edge === edge)
    )
      continue;
    const pair = random(lane + 1) < (plan.free ? 0.6 : 0.42) && space >= 2;
    for (let member = 0; member <= (pair ? 1 : 0); member++) {
      const seed = hash(lane + member);
      const kind =
        random(seed) < 0.24
          ? "senior"
          : random(seed + 5) < 0.37
            ? "runner"
            : "casual";
      const a = spawn(
        { edge, member, seed, lane, group: pair ? lane : 0, s: 0.25, d: 0 },
        plan,
        next(),
        net,
        pool.pop(),
        kind,
      );
      const lateral = pair
        ? member
          ? 0.415
          : -0.415
        : 0.39 * (random(seed + 1) - 0.5);
      a.x += Math.cos(a.yaw) * lateral;
      a.y += Math.sin(a.yaw) * lateral;
      a.oldX = a.x;
      a.oldY = a.y;
      a.width = 0.56;
      a.length = 0.96;
      a.seated = true;
      a.speed = a.desired = a.cruise = 0;
      if (
        (view.walk && overlaps(player, a)) ||
        actors.some((b) => distance(a, b) < 8 && overlaps(a, b))
      ) {
        pool.push(a);
        continue;
      }
      actors.push(a);
      space--;
    }
  }
}
