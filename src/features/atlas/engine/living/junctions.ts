import type { Edge } from "./network";
import type { Rider } from "./routing";

export function minLane(width: number, length: number) {
  // The 8 m reachability table also enforces the long chassis turn limit.
  return length > 5 || width > 2.08 ? 8 : width > 1.8 ? 7 : width > 1 ? 5.6 : 4;
}

// A turn can cross another near either end, well away from both midpoints.
// Compare the two sampled Béziers with their swept widths, allowing
// opposing straight lanes to pass independently.
function crossing(a: Edge, b: Edge, gap: number, start: number) {
  const [x, y] = a.line[a.line.length >> 1];
  const [u, v] = b.line[b.line.length >> 1];
  const reach = (a.length + b.length) * 0.6 + gap;
  if ((x - u) ** 2 + (y - v) ** 2 > reach ** 2) return false;
  // Release only the segments already cleared by the rear bumper.
  // Retain the sample before the rear for conservative clearance.
  let begin = 0;
  while (begin + 1 < b.line.length && b.ends[begin + 1] < start) begin++;
  for (const p of a.line)
    for (let i = begin; i < b.line.length; i++) {
      const q = b.line[i];
      if ((p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 < gap ** 2) return true;
    }
  return false;
}

// Outer corners sweep wider than a lane centre on a tight turn.
// Approximate the radius from the arc length and tangent change.
// This is computed once per chosen turn, outside the steering loop.
export function turnEnvelope(a: Rider, edge: Edge) {
  const points = edge.line;
  const [x, y] = points[0],
    [u, v] = points[1];
  const [p, q] = points[points.length - 2],
    [r, s] = points[points.length - 1];
  const cosine =
    ((u - x) * (r - p) + (v - y) * (s - q)) /
    Math.max(
      0.0001,
      edge.ends[1] * (edge.length - edge.ends[edge.ends.length - 2]),
    );
  if (cosine > 0.95) return a.width * 0.5;
  const radius = edge.length / Math.acos(Math.max(-1, cosine));
  return Math.hypot(radius + a.width * 0.5, a.length * 0.5) - radius;
}

// Leave room for a turning car's overhang without backing the queue
// into the upstream junction on a very short block.
export function stopDistance(a: Rider) {
  const setback = Math.min(
    a.edge.mergeSetback ?? 2.25,
    Math.max(0.1, a.edge.length - a.length - 0.5),
  );
  return a.edge.length - a.s - a.length * 0.5 - setback;
}

// Only cars at the line accrue priority. A parked vehicle or a
// follower several places back must not reserve a whole intersection.
function priority(a: Rider, stop: number) {
  // The simulation updates riders sequentially. Quantise wait credit
  // so a half-updated tick cannot make both drivers yield to each other.
  return (
    stop / Math.max(1, a.speed) -
    (a.kind === "ambulance" && stop < 8 ? 3 : 0) -
    (stop < 0.25 ? Math.floor(a.waiting) : 0)
  );
}

// A single-exit stub shorter than a car cannot hold a second queue.
// Carry the reservation through it to the next real exit.
export function throughExit(edge: Edge, length: number) {
  return edge.length < length + 1 && edge.next.length === 1
    ? edge.next[0]
    : undefined;
}

function blocksExit(a: Rider, b: Rider) {
  if (!a.target) return false;
  const exit = throughExit(a.target, a.length);
  if (
    exit !== undefined &&
    b.committed &&
    b.edge === a.edge &&
    b.s > a.s &&
    b.target === a.target
  )
    return true;
  return (
    (b.edge === a.target || b.edge.id === exit) &&
    b.s < a.length + b.length * 0.5 + 1
  );
}

function exitFull(a: Rider, near: Rider[]) {
  for (const b of near) if (b.motor && blocksExit(a, b)) return true;
  return false;
}

// Commit before the nose reaches the junction. A fluctuating ETA must
// never grant a second car a conflicting turn while the first is merging.
export function junctionLimit(a: Rider, near: Rider[], target: number) {
  const left = a.edge.length - a.s;
  if (
    !a.motor ||
    !a.target ||
    a.edge.id < 0 ||
    left > (a.edge.mergeSetback ? 20 : 13) ||
    !a.link ||
    a.committed
  )
    return target;
  const stop = stopDistance(a);
  const arrival = priority(a, stop);
  for (const b of near) {
    if (!b.motor) continue;
    if (!blocksExit(a, b)) {
      if (
        !b.link ||
        !b.target ||
        b.edge === a.edge ||
        b.target === a.edge ||
        b.edge === a.target
      )
        continue;
      const merge =
        b.target === a.target ||
        throughExit(a.target, a.length) === b.target.id;
      const ahead = stopDistance(b);
      if (b.edge.id >= 0 && !b.committed) {
        if (Number.isFinite(b.redGap)) continue;
        const other = priority(b, ahead);
        // Save a complete gap for an older queue after one route
        // reconsideration. Smaller vehicles could otherwise keep taking
        // partial openings. The older driver must still check its exit.
        const holdForMerge = b.waiting >= 4 && merge;
        if (
          ahead > 10 ||
          other > arrival ||
          (other === arrival && b.id > a.id) ||
          (!holdForMerge && exitFull(b, near))
        )
          continue;
      }
      if (
        !merge &&
        throughExit(b.target, b.length) !== a.target.id &&
        !crossing(
          a.link,
          b.link,
          a.envelope + b.envelope + 0.16,
          b.edge.id < 0 ? b.s - 0.5 * b.length : 0,
        )
      )
        continue;
    }
    return Math.min(target, Math.sqrt(5 * Math.max(0, stop)));
  }
  if (stop <= 0.25 + a.speed * 0.2 + a.speed ** 2 / 6) a.committed = true;
  return target;
}
