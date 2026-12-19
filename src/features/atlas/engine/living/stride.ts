import { cycleAt, footCycle, humanLeg, legAngles, smooth } from "../gait";
import type { Actor } from "./types";

export function strideReach(kind: string, seed: number) {
  const base = kind === "senior" ? 0.245 : kind === "runner" ? 0.451 : 0.328;
  return base * (1 + 0.043 * Math.sin(seed * 0.034));
}

// Extend the player's stride into a sprint. Apply the same gain to stride
// length and its reciprocal to new travel only, keeping phase continuous.
export function strideGain(speed: number) {
  return (
    1 + 0.19 * smooth((speed - 1.4) / 0.9) + 0.81 * smooth((speed - 2.3) / 3.25)
  );
}

// At cruise the horizontal ankle velocity cancels ground speed during stance.
// Runners have a shorter stance and a flight interval between footfalls.
export function gait(
  a: Pick<Actor, "kind" | "speed" | "seed" | "travel">,
  height: number,
  speed = a.speed,
  steps = a.travel,
) {
  const run =
    a.kind === "runner"
      ? smooth((speed - 1.24) / 0.9)
      : smooth((speed - 1.7) / 1.15);
  const move = smooth(speed / 0.73);
  const reach = strideReach(a.kind, a.seed);
  const cycle = cycleAt(
    steps / ((reach * 4 * height) / humanLeg.stature) + (a.seed & 255) / 256,
  );
  const wave = Math.cos(cycle * 2 * Math.PI);
  const gain = a.kind === "hiker" ? strideGain(speed) : 1;
  const contact = 0.55 - 0.205 * run - 0.053 * smooth(gain - 1.2);
  const rise = Math.sin(Math.PI * (cycle * 2 - contact));
  const natural =
    0.936 -
    move * (0.014 + 0.051 * wave ** 2) +
    run * (0.047 * rise ** 2 - 0.034);
  function target(side: number) {
    const { forward, stance, swing, arc } = footCycle(
      cycle + (side === 1 ? 0 : 0.5),
      contact,
      4 * reach * move * gain,
    );
    const heel = 1 - smooth(stance / 0.2) + smooth((swing - 0.64) / 0.36);
    const toes = smooth((stance - 0.65) / 0.35) * (1 - smooth(swing / 0.72));
    const pitch =
      move * ((0.15 - 0.105 * run) * heel - (0.31 + 0.36 * run) * toes);
    const sole =
      0.096 * Math.cos(pitch) + (pitch < 0 ? -0.187 : 0.08) * Math.sin(pitch);
    const lift = move * (0.065 + 0.105 * run) * arc * (1.42 - swing);
    const z = sole + lift;
    return {
      forward,
      pitch,
      swing,
      lift,
      z,
      limit: z + Math.sqrt(0.842 ** 2 - forward ** 2),
    };
  }
  const left = target(-1),
    right = target(1);
  // A braking runner can still have a long stride when the flight phase is
  // gone. Lower the pelvis before solving to preserve both foot contacts.
  const hip = Math.min(natural, left.limit, right.limit);
  function leg(side: number) {
    const { forward, z, pitch } = side === 1 ? right : left;
    const angles = legAngles(forward, hip - z);
    return {
      hip: angles.hip,
      knee: angles.knee,
      ankle: angles.ankle + pitch,
      forward,
    };
  }
  return {
    cycle,
    left,
    right,
    hip,
    move,
    run,
    wave,
    leg,
    sway: Math.sin(2 * Math.PI * cycle) * move,
  };
}

export function blendSpeed(last: number, next: number, elapsed: number) {
  if (elapsed > 0.45 || elapsed < 0) return next;
  return next + (last - next) * Math.exp(-elapsed * (next < last ? 18 : 12));
}

// Short shuffling steps cover less distance per cycle. Integrate distance
// increments so a change in speed never re-phases a whole journey.
export function stepDistance(metres: number, speed: number) {
  return metres / Math.max(0.19, smooth(speed / 0.73));
}

// The pose, not a model pool slot, owns gait progress. Its travel is stride
// distance for both representations. Physical distance stays on the rider.
export type Stride = Pick<Actor, "speed" | "travel"> & {
  last: number;
  distance: number;
};

export function advanceStride(
  p: Stride,
  seconds: number,
  speed: number,
  distance: number,
) {
  const elapsed = seconds - p.last;
  p.speed = blendSpeed(p.speed, speed, elapsed);
  const delta = distance - p.distance;
  if (elapsed < 0 || elapsed > 0.45 || delta < 0) p.travel = distance;
  else p.travel += stepDistance(delta, p.speed);
  p.distance = distance;
  p.last = seconds;
}
