import { humanLeg, legAngles, smooth } from "../gait";
import { gait } from "./stride";
import { support, type Anchor, type Base } from "./support";
import type { Actor } from "./types";

export type Human = Base &
  Pick<
    Actor,
    | "kind"
    | "speed"
    | "travel"
    | "seed"
    | "turn"
    | "id"
    | "attention"
    | "checking"
    | "talk"
    | "rest"
    | "seated"
  >;
export type Action = {
  low: number;
  wet: number;
  jump: number;
  pitch: number;
  // Unit vector of motion in the horizontal plane of the torso.
  reverse: boolean;
  braking?: boolean;
  articulatedShoe?: boolean;
  right: number;
  forward: number;
};

// Contact samples on the skinned shoe. The front of the sole bends about
// the ball of the foot, while the hiking boot has one rigid outsole.
export function soleHeight(pitch: number, boot: boolean) {
  const c = Math.cos(pitch),
    s = Math.sin(pitch);
  if (boot)
    return Math.max(
      0.096 * c - 0.061 * s + 0.113 * Math.abs(s),
      0.09324 * c - 0.061 * s + 0.138 * Math.abs(s),
    );
  if (pitch >= 0) return 0.096 * c + 0.071 * s;
  return Math.max(
    0.093867 * c - 0.1124 * s + 0.002133,
    0.081612 * c - 0.13047 * s + 0.012088,
  );
}

// Rolling the shoe moves the ankle relative to the planted heel or toe.
// Use the ball joint on articulated shoes and the outsole edge on boots.
function soleOffset(pitch: number, boot: boolean) {
  const pivot = pitch >= 0 ? (boot ? -0.077 : -0.071) : boot ? 0.199 : 0.128;
  const depth = boot ? 0.09324 : pitch >= 0 ? 0.096 : 0.08;
  return pivot * (1 - Math.cos(pitch)) - depth * Math.sin(pitch);
}

type Stride = ReturnType<typeof gait>;

function target(
  a: Human,
  pose: Stride,
  feet: Anchor[],
  side: number,
  body: { shift: number; yaw: number; roll: number },
  tread: number,
  seconds: number,
  action?: Action,
) {
  const t = side === 1 ? pose.right : pose.left;
  const state = feet[side === 1 ? 1 : 0];
  const other = feet[side === 1 ? 0 : 1];
  const rigid = !!action && !action.articulatedShoe;
  const hipX = side * (rigid ? 0.093 : 0.091);
  const low = action?.low ?? a.rest ?? 0,
    wet = action?.wet ?? 0,
    jump = action?.jump ?? 0;
  const grounded = (1 - wet) * (1 - jump);
  const right = action?.right ?? 0,
    forward = action?.forward ?? 1;
  const reach = t.forward * grounded * (1 - 0.46 * low);
  const pitch = t.pitch * grounded * (1 - 0.54 * low) * forward;
  // Treat the last 3 mm of travel as sole contact. During braking the
  // swing can die out mid-cycle and never reach its nominal stance phase.
  const boot = action && grounded === 1 && low === 0;
  const s = support(
    a,
    state,
    hipX + (right * reach) / a.width,
    a.seated ? 0.455 + side * 0.022 : reach * forward,
    boot && t.lift <= 0.003 ? 0 : t.swing,
    grounded * pose.move * (1 - low),
    action?.reverse,
    boot ? seconds : undefined,
    boot && other.settle === undefined && (action?.braking || a.speed < 0.15),
  );
  const lateral =
    s.right - body.shift - hipX * Math.cos(body.roll) * Math.cos(body.yaw);
  const y =
    s.forward +
    soleOffset(pitch, rigid) +
    side * 0.1 * jump -
    hipX * Math.cos(body.roll) * Math.sin(body.yaw) +
    0.17 * low +
    wet * side * tread * 0.12;
  const z =
    s.ground * grounded +
    soleHeight(pitch, rigid) +
    grounded * t.lift +
    (0.105 + side * 0.031) * jump +
    0.13 * wet;
  const offset = -hipX * Math.sin(body.roll);
  const reach2 = (humanLeg.thigh + humanLeg.shin - 0.003) ** 2;
  const limit =
    z - offset + Math.sqrt(Math.max(0.01, reach2 - y * y - lateral * lateral));
  return { lateral, y, z, offset, pitch, limit };
}

function solve(hip: number, p: ReturnType<typeof target>) {
  const down = hip + p.offset - p.z;
  const angles = legAngles(p.y, Math.hypot(down, p.lateral));
  return {
    hip: angles.hip,
    knee: angles.knee,
    roll: -Math.atan2(p.lateral, down),
    pitch: p.pitch,
  };
}

export function biped(
  a: Human,
  feet: Anchor[],
  seconds: number,
  reduced: boolean,
  action?: Action,
) {
  const stride = gait(a, a.scale * humanLeg.stature);
  const low = action?.low ?? a.rest ?? 0,
    jump = action?.jump ?? 0,
    wet = action?.wet ?? 0;
  const grounded = (1 - wet) * (1 - jump);
  const move = stride.move * grounded,
    run = stride.run * grounded;
  const phase = stride.cycle * 2 * Math.PI;
  const time = seconds + (a.seed % 271);
  const breath = reduced ? 0 : Math.sin(time * (1.48 + 0.043 * (a.seed & 15)));
  const settle = reduced
    ? 0
    : (1 - move) *
      (1 - low) *
      grounded *
      Math.sin(time * 0.58 + Math.sin(time * 0.36));
  const shift =
    grounded * stride.sway * 0.028 +
    0.011 * breath * (1 - move) +
    0.021 * settle;
  const yaw = (0.085 + 0.027 * run) * Math.cos(phase - 0.09) * move;
  const roll =
    -0.043 * move * Math.sin(phase - 0.31) +
    breath * 0.014 * (1 - move) -
    0.026 * settle;
  const pelvis = { shift, yaw, roll };
  const left = target(a, stride, feet, -1, pelvis, breath, seconds, action);
  const right = target(a, stride, feet, 1, pelvis, breath, seconds, action);
  const natural = a.seated
    ? 0.466 / a.scale + 0.084
    : 0.936 + (stride.hip - 0.936) * grounded - 0.44 * low - 0.084 * jump;
  const hip = Math.min(natural, left.limit, right.limit);
  return {
    hip,
    shift,
    yaw,
    roll,
    left: solve(hip, left),
    right: solve(hip, right),
    time,
    phase,
    breath,
    move,
    run,
  };
}

export function armSwing(
  body: Pick<
    ReturnType<typeof biped>,
    "phase" | "move" | "run" | "breath" | "time"
  >,
  side: number,
  seed: number,
  carry: boolean,
  talking: boolean,
  action?: Action,
) {
  const { phase, move, run, breath, time } = body;
  const low = action?.low ?? 0,
    wet = action?.wet ?? 0,
    jump = action?.jump ?? 0;
  const variance = (seed % 23) / 23;
  const lag = 0.11 + 0.17 * variance;
  const amplitude =
    (0.255 + 0.085 * variance + run * 0.16) * (carry ? 0.36 : 1);
  const shoulder = -side * Math.cos(phase - lag) * move;
  const elbow = -side * Math.cos(phase - lag - 0.47) * move;
  const wrist = -side * Math.cos(phase - lag - 0.78) * move;
  const emphasis =
    talking && side === 1
      ? smooth((Math.sin(time * 1.72) - 0.51) / 0.49) * (0.82 - 0.41 * move)
      : 0;
  const relaxed = (1 - move) * breath;
  return {
    clavicle: 0.048 * shoulder + 0.024 * relaxed + 0.065 * emphasis,
    shoulder:
      -0.14 +
      amplitude * shoulder -
      0.43 * run -
      side * 0.28 * jump +
      0.036 * relaxed +
      0.26 * emphasis +
      wet * 0.42 * breath,
    spread:
      -side *
      ((carry ? 0.24 : 0.12) +
        0.042 * run +
        wet * (0.58 + 0.15 * breath) +
        0.27 * jump +
        0.028 * emphasis),
    elbow:
      0.255 +
      0.068 * variance +
      0.084 * move +
      0.92 * run +
      0.44 * low +
      0.46 * wet +
      0.26 * jump +
      0.68 * emphasis +
      (carry ? 0.41 : 0.119 * elbow) +
      0.031 * breath,
    wrist: 0.064 * wrist + 0.17 * emphasis + 0.04 * breath - 0.096 * run,
    curl:
      side *
      (0.16 +
        0.16 * variance +
        0.12 * run +
        0.042 * wrist -
        0.09 * emphasis +
        0.021 * breath),
  };
}
