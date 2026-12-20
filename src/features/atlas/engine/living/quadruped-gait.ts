import { cycleAt, footCycle, smooth, solveChain } from "../gait";
import { support, type Anchor, type Base } from "./support";
import { species, type Species } from "./animals";
import type { Actor } from "./types";

export function trotWeight(kind: Species, speed: number, scale: number) {
  const { trot, blend } = species[kind];
  return smooth((speed / Math.sqrt(scale) - trot) / blend);
}
export const animalPhase = (
  kind: Species,
  travel: number,
  seed: number,
  scale: number,
) => cycleAt(travel / (species[kind].stride * scale) + (seed & 255) / 256);

type Body = Base &
  Pick<
    Actor,
    "seed" | "travel" | "speed" | "turn" | "rest" | "alert" | "attention"
  >;

// Read the flexed rest pose once per skin. The two front elbows and rear
// stifles bend in opposite directions. Rear limbs include a distal hock.
export type Joint = { x: number; y: number; z: number };
export function anatomy(kind: Species, read: (name: string) => Joint) {
  const chest = read("chest");
  function chain(front: boolean) {
    const prefix = front ? "rightFront" : "rightRear";
    const pivot = read(prefix + "Upper");
    const a = read(prefix + "Lower"),
      b = read(prefix + (front ? "Paw" : "Hock"));
    const end = front ? { x: 0, y: 0, z: 0 } : read(prefix + "Paw");
    const base = front ? chest.y : 0;
    return {
      upper: Math.hypot(a.y, a.z),
      lower: Math.hypot(b.y, b.z),
      first: Math.atan2(a.y, -a.z),
      second: Math.atan2(b.y, -b.z),
      pole: front ? -1 : 1,
      pivot,
      base,
      groundY: base + pivot.y + a.y + b.y + end.y,
      pad: species[kind].height + pivot.z + a.z + b.z + end.z,
      distal: Math.hypot(end.y, end.z),
      hockBind: front ? 0 : Math.atan2(end.y, -end.z),
    };
  }
  return { kind, fore: chain(true), hind: chain(false) };
}
type Skeleton = ReturnType<typeof anatomy>;

export function pawCycle(
  kind: Species,
  phase: number,
  front: boolean,
  side: number,
  trot: number,
  move: number,
) {
  // Ipsilateral hind then fore at a walk. At a trot opposing diagonal
  // limbs touch together and the suspension interval grows.
  const shape = species[kind];
  const offset =
    (side < 0 ? 0.5 : 0) -
    (front ? shape.offset + (0.5 - shape.offset) * trot : 0);
  const duty =
    (shape.duty + (front ? 0.02 : -0.02)) * (1 - trot) + 0.424 * trot;
  const step = footCycle(phase + offset, duty, shape.stride * move);
  return {
    ...step,
    lift:
      move *
      shape.lift *
      (1 + 0.57 * trot) *
      step.arc *
      (1.32 - 0.68 * step.swing),
  };
}

function target(
  skeleton: Skeleton,
  a: Body,
  foot: Anchor,
  phase: number,
  trot: number,
  move: number,
  front: boolean,
  side: number,
  chest: number,
  shift: number,
  sit: number,
  chestY: number,
  chestZ: number,
) {
  const { kind } = skeleton;
  const link = front ? skeleton.fore : skeleton.hind;
  const { pivot, distal, hockBind } = link;
  const t = pawCycle(kind, phase, front, side, trot, move);
  const x = (kind === "cat" ? 0.018 : pivot.x) * side;
  // Aim for the midpoint of the next support arc. Fore and hind paws
  // sweep opposite ways on a bend, even when the body has the same yaw.
  const y = link.groundY + (front ? 0 : 0.315 * species[kind].height * sit);
  const curve = Math.max(
    -1.25,
    Math.min(1.25, (foot.turnRate * a.scale) / Math.max(0.55, a.speed)),
  );
  const theta = curve * t.forward;
  const c = Math.cos(theta),
    s = Math.sin(theta);
  const strideX = Math.abs(curve) > 0.0001 ? (c - 1) / curve : 0;
  const strideY = Math.abs(curve) > 0.0001 ? s / curve : t.forward;
  const stance = support(
    a,
    foot,
    x * c - y * s + strideX,
    x * s + y * c + strideY,
    t.swing,
    move,
  );
  const tilt = front ? chest : 0;
  const shoulderY =
    link.base +
    (front ? chestY : 0) +
    pivot.y * Math.cos(tilt) -
    pivot.z * Math.sin(tilt);
  const shoulderZ =
    (front ? chestZ : 0) + pivot.y * Math.sin(tilt) + pivot.z * Math.cos(tilt);
  const hoof = kind === "cow" || kind === "goat";
  const hockAngle =
    hockBind +
    1.04 * sit +
    (hoof ? 0.74 : 1) *
      ((0.997 * t.forward) / species[kind].stride - 0.44 * t.arc * move);
  const forward =
    stance.forward - shoulderY - (front ? 0 : distal * Math.sin(hockAngle));
  const lateral = stance.right - pivot.x * side - shift;
  const targetZ = stance.ground + link.pad + t.lift;
  const heel = front ? 0 : distal * Math.cos(hockAngle);
  const length = link.upper + link.lower - 0.004;
  const vertical = Math.sqrt(Math.max(0, length ** 2 - forward ** 2)) + heel;
  const limit =
    targetZ -
    shoulderZ +
    Math.sqrt(Math.max(0.0001, vertical ** 2 - lateral ** 2));
  return {
    link,
    stance,
    lift: t.lift,
    limit,
    lateral,
    forward,
    shoulderZ,
    targetZ,
    hockAngle,
    front,
    pitch: (hoof ? -0.23 : -0.36) * t.arc * move * (1 - t.swing),
  };
}
function solve(p: ReturnType<typeof target>, hip: number) {
  const {
    link,
    lateral,
    forward,
    shoulderZ,
    targetZ,
    hockAngle,
    front,
    pitch,
  } = p;
  const { distal, hockBind } = link;
  const down = hip + shoulderZ - targetZ;
  const roll = -Math.atan2(lateral, down);
  const { upper, lower } = solveChain(
    forward,
    // Abduction rotates the full chain, including the metatarsal.
    Math.hypot(down, lateral) - (front ? 0 : distal * Math.cos(hockAngle)),
    link.upper,
    link.lower,
    link.pole,
  );
  const hipAngle = upper - link.first;
  const knee = lower + link.first - link.second;
  const hock = front ? 0 : hockAngle - hockBind - hipAngle - knee;
  return {
    hip: hipAngle,
    knee,
    roll,
    hock,
    pitch,
    stance: p.stance,
    lift: p.lift,
  };
}

export function quadrupedPose(
  skeleton: Skeleton,
  a: Body,
  feet: Anchor[],
  seconds: number,
  reduced: boolean,
) {
  const { kind } = skeleton;
  const cycle = animalPhase(kind, a.travel, a.seed, a.scale);
  const t = cycle * 2 * Math.PI;
  const move = smooth(a.speed / 0.73);
  const trot = trotWeight(kind, a.speed, a.scale);
  const { height } = species[kind];
  const gain = height / 0.43;
  const weight = kind === "cow" ? 0.67 : kind === "cat" ? 0.77 : 1;
  const alert = reduced ? 0 : (a.alert ?? 0);
  // Positive attention means looking left. Load the opposite side, lowering
  // the shoulders before solving the anchored legs in the same frame.
  const brace = alert * (1 - 0.6 * trot);
  const retreat = height * 0.045 * weight * brace * Math.sin(a.attention ?? 0);
  const shift =
    retreat +
    gain * weight * 0.01 * Math.sin(t - 0.13) * move * (1 - 0.72 * trot);
  const time = seconds + (a.seed % 251);
  const sit = kind === "cat" || kind === "dog" ? (a.rest ?? 0) * (1 - move) : 0;
  const inhale = reduced
    ? 0
    : 0.011 * Math.sin(time * (kind === "cow" ? 1.86 : 2.74));
  const angle = sit * (kind === "cat" ? 0.565 : 0.66) - 0.045 * weight * brace;
  const chest =
    weight * 0.036 * Math.sin(2 * t - 0.18) * move +
    angle +
    inhale * (1 - move);
  // Rotate the spine about the hindquarters, not the centre of the ribs.
  // The same arc must drive the render node and the front-leg IK roots.
  const lever = skeleton.fore.base - skeleton.hind.pivot.y;

  const chestY = lever * (Math.cos(angle) - 1),
    chestZ = lever * Math.sin(angle);

  const get = (i: number) =>
    target(
      skeleton,
      a,
      feet[i],
      cycle,
      trot,
      move,
      i < 2,
      i % 2 === 0 ? -1 : 1,
      chest,
      shift,
      sit,
      chestY,
      chestZ,
    );
  const lf = get(0),
    rf = get(1),
    lr = get(2),
    rr = get(3);
  const natural =
    height * (1 - 0.661 * sit) -
    gain *
      move *
      (0.017 + weight * (0.009 + 0.013 * trot) * Math.cos(2 * t - 0.51));
  const hip = Math.min(natural, lf.limit, rf.limit, lr.limit, rr.limit);

  const sniff = reduced
    ? 0
    : smooth((Math.sin(time * 1.21) - 0.21) / 0.79) *
      (1 - move) *
      (1 - sit) *
      (1 - alert);
  const wag = reduced
    ? 0
    : (1 - 0.66 * alert) *
      (0.12 + 0.22 * smooth(Math.sin(0.8 * time))) *
      Math.sin(
        time * (kind === "cat" ? 2.1 : kind === "cow" ? 2.7 : 6.4) +
          Math.sin(time * 1.6),
      );
  return {
    hip,
    chest,
    chestY,
    chestZ,
    alert,
    sit,
    shift,
    t,
    move,
    trot,
    time,
    sniff,
    wag,
    legs: [solve(lf, hip), solve(rf, hip), solve(lr, hip), solve(rr, hip)],
  };
}
