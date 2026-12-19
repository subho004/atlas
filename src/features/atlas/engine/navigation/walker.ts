import { createResponse } from "./response";
import type { Point } from "./obstacles";

const gravity = 9.81;
const draft = 0.9;
const clamp = (x: number) => Math.min(1, Math.max(0, x));
type Contact = (x: number, y: number) => number;
type Move = (right: number, forward: number, east: number) => void;

export function createWalker(
  terrain: Contact,
  surface: (x: number, y: number) => { level: number; depth: number },
) {
  const horizontal = createResponse();
  let water = true,
    wind = 0,
    phase = 0;
  let immersion = 0,
    feet: number | undefined,
    velocity = 0,
    airborne = 0,
    crouchAmount = 0;
  let speed = 0,
    stride = 0;

  let reverse = false;
  function reset() {
    reverse = false;
    horizontal.reset();
    feet = undefined;
    immersion = velocity = airborne = crouchAmount = speed = stride = phase = 0;
  }

  function vertical(dt: number, bed: number, level: number, low: boolean) {
    const z = feet ?? bed;
    const displacement = level - z;
    const wet = clamp(displacement / draft);
    phase += dt * (2.8 + 0.05 * wind);
    const ripple = (0.02 + 0.002 * wind) * Math.sin(phase);
    // Submerged volume grows with draft. Apply vertical drag only during contact.
    const buoyancy = wet
      ? gravity * clamp((displacement + ripple) / (2 * draft)) * 2
      : 0;
    const acceleration = buoyancy - gravity - velocity * wet * 4;
    const next = z + dt * (velocity + 0.5 * dt * acceleration);
    // A flat lake above sloping DEM cells can produce a vertical edge at shore.
    const snap =
      velocity === 0 &&
      !immersion &&
      !airborne &&
      level === -Infinity &&
      z - bed < 0.16;
    feet = snap ? bed : Math.max(bed, level - 1.3, next);
    velocity = feet > bed ? velocity + dt * acceleration : 0;
    immersion = clamp((level - feet) / draft);
    airborne = immersion ? 0 : Math.max(0, feet - bed);
    crouchAmount = Math.min(
      1 - immersion,
      clamp(crouchAmount + ((low ? 1 : -1) * dt * 4) / 0.58),
    );
  }

  function step(
    dt: number,
    pose: Point,
    right: number,
    forward: number,
    low: boolean,
    rate: number,
    move: Move,
  ) {
    const count = Math.ceil(
      Math.max(60, (Math.max(rate, horizontal.speed()) + 0.4) / 0.13) * dt,
    );
    const h = dt / count;
    const damping = airborne ? 3 : right || forward ? 11 : 17;
    let travel = 0,
      signed = 0;
    for (let i = 0; i < count; i++) {
      const { x, y } = pose;
      feet ??= terrain(x, y);
      const delta = horizontal.advance(
        right,
        forward,
        rate * (1 - 0.64 * immersion),
        h,
        damping,
      );
      const current = 0.02 * wind * immersion * h;
      if (delta.right || delta.forward || current)
        move(delta.right, delta.forward, current);
      const moved = Math.hypot(pose.x - x, pose.y - y);
      travel += moved;
      // Keep the previous leading foot while lateral motion dominates.
      // A vanishing forward component must not flip the body by 180°.
      const length = Math.hypot(delta.right, delta.forward);
      if (length < 1e-7) reverse = false;
      else if (delta.forward < -0.5 * length) reverse = true;
      else if (delta.forward > 0.5 * length) reverse = false;
      signed += reverse ? -moved : moved;
      const { level, depth } = water
        ? surface(pose.x, pose.y)
        : { level: -Infinity, depth: 0 };
      const floor = terrain(pose.x, pose.y);
      vertical(h, depth ? Math.min(floor, level - depth) : floor, level, low);
    }
    speed = travel / dt;
    stride += signed;
  }
  function state(bed: number) {
    return {
      immersion,
      feetZ: feet ?? bed,
      crouchAmount,
      airborne,
      stride,
      speed,
    };
  }
  return {
    stop: horizontal.reset,
    reset,
    step,
    state,
    enter(level: number) {
      reset();
      feet = level - draft;
      immersion = 1;
      water = true;
    },
    weather(enabled: boolean, value: number) {
      water = enabled;
      wind = enabled ? Math.max(0, Math.min(20, value)) : 0;
    },
    jump() {
      if (!airborne && velocity === 0 && immersion < 1) velocity = 4.4;
    },
  };
}
