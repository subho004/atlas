import {
  blendSpeed,
  stepDistance,
  strideGain,
  strideReach,
} from "../living/stride";
import { angle } from "../living/network";
import type { createNavigation } from "./index";
type Motion = ReturnType<ReturnType<typeof createNavigation>["update"]>;
type Step = Pick<
  Motion,
  | "x"
  | "y"
  | "feetZ"
  | "airborne"
  | "immersion"
  | "stride"
  | "speed"
  | "heading"
  | "pitch"
  | "crouchAmount"
>;
const rad = Math.PI / 180;
// Start over the supporting boot, halfway through the 55% walking stance.
const midStance = 0.275 * 4 * strideReach("hiker", 0);

export function createFootwork(floor: (x: number, y: number) => number) {
  let last = -1,
    distance = 0,
    travel = 0,
    speed = 0,
    x = 0,
    y = 0,
    facing = 0,
    lead = 0,
    wasAirborne = false,
    landing = -Infinity;
  return (p: Step, time: number) => {
    const dt = 0.001 * (time - last);
    const jump = Math.min(1, p.airborne * 3),
      wet = p.immersion;
    const dx = p.x - x,
      dy = p.y - y,
      delta = p.stride - distance;
    const yaw = -p.heading * rad;
    const reset =
      dt < 0 || dt > 0.25 || Math.hypot(dx, dy) > 0.85 || last === -1;
    if (reset) landing = -Infinity;
    else if (wasAirborne && !jump && !wet) landing = time;
    wasAirborne = jump > 0;
    const elapsed = (time - landing) / 280;
    const flex = elapsed < 1 ? 0.18 * Math.sin(Math.PI * elapsed) ** 2 : 0;
    speed = reset ? p.speed : blendSpeed(speed, p.speed, dt);
    const step =
      stepDistance(delta, speed) /
      strideGain(speed) /
      (1 - 0.46 * p.crouchAmount);
    travel =
      reset || speed < 0.03
        ? midStance
        : travel + step * (1 - wet) * (1 - jump);
    // Pivot toward the actual path when strafing. Reverse travel walks the
    // same stride backwards and keeps the torso facing the camera heading.
    const direction = delta < 0 ? -1 : 1;
    const heading =
      Math.abs(delta) > 0.0001
        ? Math.atan2(-direction * dx, direction * dy)
        : yaw;
    const pivot = angle(heading - facing) * (1 - Math.exp(-dt * 12));
    facing = reset
      ? yaw
      : facing + Math.min(5.3 * dt, Math.max(-5.3 * dt, pivot));
    // A change of stride sign flips the requested axis by half a turn.
    // The feet can turn ahead of the hips, but cannot change sides instantly.
    const advance = angle(heading - lead);
    lead = reset ? yaw : lead + Math.max(-9 * dt, Math.min(9 * dt, advance));
    const side = angle(lead - facing);
    last = time;
    distance = p.stride;
    x = p.x;
    y = p.y;
    return {
      human: {
        id: 0,
        seed: 0,
        kind: "hiker",
        x,
        y,
        z: p.feetZ + 0.077 * (1 - wet),
        yaw: facing,
        speed,
        travel,
        turn: angle(yaw - facing),
        scale: 1,
        width: 1,
        floor,
      },
      action: {
        braking: speed - p.speed > 0.2,
        low: Math.min(1, p.crouchAmount + flex),
        reverse: direction < 0,
        wet,
        jump,
        pitch: p.pitch * rad,
        right: -Math.sin(side),
        forward: Math.cos(side),
      },
    };
  };
}
