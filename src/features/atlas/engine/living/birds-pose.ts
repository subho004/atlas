import { ease, type BirdSample, type bird } from "./birds-flight";
import { random } from "./schedule";
import type { rig } from "../rig";
import type { Model } from "cesium";

type Bird = ReturnType<typeof bird>;
type Rig = ReturnType<typeof rig>;
const tau = 2 * Math.PI;

export function pose(q: Bird, s: BirdSample, t: number) {
  const u = s.phase,
    airborne = u >= 0;
  const clock = t + random(q.site.id + 63) * 7;
  const flare = airborne ? ease((u - 0.65) / 0.26) * ease((1 - u) / 0.08) : 0;
  const flight =
    (q.flight?.diverted ? 1 : ease(u / 0.14)) * ease((1 - u) / 0.19);
  const open = (q.flight?.diverted ? 1 : ease(u / 0.1)) * ease((1 - u) / 0.08);
  const beat =
    tau * ((q.site.crow ? 4.6 : 7.3) * t + 0.16 * Math.sin(Math.PI * u));
  const glide = q.site.crow
    ? ease((u - 0.32) / 0.14) * ease((0.74 - u) / 0.17)
    : 0;
  const drive = (1 - 0.8 * glide) * open;
  const stroke = (0.11 + 0.91 * Math.sin(beat)) * drive;
  const wrist = -0.54 * Math.cos(beat) * drive;
  const pitch =
    (q.site.crow ? -0.405 : -0.49) * s.peck -
    0.15 * flight +
    0.33 * flare +
    0.026 * Math.sin(3.8 * clock);
  // A short thrust advances the head. The neck retracts during the longer
  // hold while the legs carry the body forward underneath the head.
  const step = (s.step / Math.PI) % 1;
  const thrust = (ease(step / 0.27) - step - 0.36) * s.walking;
  const neck = -1.16 * s.peck - 0.39 * flight - 0.5 * thrust;
  const look =
    Math.sin(1.53 * clock + Math.sin(0.93 * clock)) *
    0.7 *
    (1 - open) *
    (1 - s.peck);
  const head = -0.81 * (neck + pitch) - 0.15 * flight - 1.05 * s.peck;
  const fan = 0.22 * open + 0.16 * flare;
  return {
    open,
    flight,
    stroke,
    wrist,
    pitch,
    neck,
    look,
    head,
    fan,
    flare,
    clock,
  };
}

const thigh = Math.hypot(0.023, 0.038),
  lower = Math.hypot(0.022, 0.037);
const knee = Math.atan2(-0.023, 0.038),
  ankle = Math.atan2(0.022, 0.037);
const bend = (a: number, b: number, d: number) =>
  Math.acos(Math.max(-1, Math.min(1, (d * d + a * a - b * b) / (2 * d * a))));

// Work in bind metres. Cancel body pitch through the leg chain during
// pecking and keep the toes planted throughout the stance half-cycle.
export function stepLeg(
  pitch: number,
  step: number,
  flight: number,
  stance = 1,
) {
  const v = (step / tau) % 1;
  const reach = v < 0.5 ? 0.5 - 2 * v : ease((v - 0.5) * 2) - 0.5;
  const swing = Math.sin(Math.PI * Math.max(0, 2 * v - 1)) ** 2;
  const dy =
    0.005 +
    0.069 * reach * stance -
    0.006 * Math.cos(pitch) -
    0.021 * Math.sin(pitch);
  const down =
    0.096 +
    0.006 * Math.sin(pitch) -
    0.021 * Math.cos(pitch) -
    0.016 * swing * stance;
  const d = Math.hypot(dy, down),
    axis = Math.atan2(dy, down);
  const top =
    (axis - bend(thigh, lower, d) - knee) * (1 - flight) - 1.14 * flight;
  const bottom =
    (axis + bend(lower, thigh, d) - ankle) * (1 - flight) - 0.24 * flight;
  return {
    upper: top - pitch,
    lower: bottom - top,
    toe: -bottom - 1.89 * flight,
  };
}

export function animate(
  skeleton: Rig,
  body: Model,
  q: Bird,
  s: BirdSample,
  t: number,
) {
  const p = pose(q, s, t);
  const rotate = skeleton.rotate;
  rotate(body, "body", p.pitch, s.bank);
  rotate(body, "neck", p.neck, 0, 0.21 * p.look);
  rotate(body, "head", p.head, 0.07 * p.look, p.look);
  rotate(
    body,
    "tail",
    0.14 * p.flight + 0.31 * p.flare - 0.21 * s.peck,
    0,
    0.063 * Math.sin(2.27 * p.clock),
  );
  for (const side of ["left", "right"]) {
    const sign = side === "left" ? -1 : 1;
    const sweep = 0.83 * (1 - p.open) + 0.12 * Math.abs(p.wrist);
    rotate(
      body,
      side + "Wing",
      0.21 * p.flare,
      -sign * p.stroke,
      -sign * sweep,
      Math.max(0.001, p.open),
    );
    rotate(
      body,
      side + "Wrist",
      -0.22 * p.wrist,
      -sign * p.wrist,
      -sign * 0.2 * Math.max(0, -p.wrist),
    );
    rotate(body, side + "Fold", 0, 0, 0, Math.max(0.001, 1 - p.open));
    rotate(body, side + "Fan", 0, 0, sign * p.fan);
    const foot = stepLeg(
      p.pitch,
      s.step + (sign > 0 ? Math.PI : 0),
      p.flight,
      ease(s.walking * 6),
    );
    rotate(body, side + "Shank", foot.upper);
    rotate(body, side + "Ankle", foot.lower);
    rotate(body, side + "Foot", foot.toe);
  }
}
