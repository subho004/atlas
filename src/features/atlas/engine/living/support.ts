import { smooth } from "../gait";

export type Anchor = {
  x: number;
  y: number;
  contact: boolean;
  reverse?: boolean;
  settle?: number;
  turnRate: number;
  dx: number;
  dy: number;
};
export const anchor = (): Anchor => ({
  x: 0,
  y: 0,
  contact: false,
  turnRate: 0,
  dx: 0,
  dy: 0,
});

export type Base = {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  width: number;
  floor?: (x: number, y: number) => number;
};

// Anchor the supporting foot in world space, including while the actor
// rounds a bend. Carry the last correction into the swing and ease it out.
// Bounds allow a pivot or a sidestep to release an unreachable foothold.
export function support(
  a: Base,
  state: Anchor,
  right: number,
  forward: number,
  swing: number,
  weight: number,
  reverse = false,
  bootTime?: number,
  canSettle = false,
) {
  const c = Math.cos(a.yaw),
    s = Math.sin(a.yaw);
  const x = a.x + a.scale * (right * a.width * c - forward * s);
  const y = a.y + a.scale * (right * a.width * s + forward * c);
  let lift = 0;
  const boot = bootTime !== undefined;
  if (!boot) state.settle = undefined;
  // Keep the take-off point during the small recovery step, even if
  // normal gait resumes before it lands.
  if (boot && state.settle !== undefined) {
    state.dx = state.x - x;
    state.dy = state.y - y;
  } else if (swing === 0 && (boot || weight > 0.05)) {
    if (!state.contact) {
      // Turning back mid-swing lands on the same side of the arc.
      const returning =
        state.reverse !== undefined && state.reverse !== reverse;
      state.x = x + (returning ? state.dx : 0);
      state.y = y + (returning ? state.dy : 0);
      state.contact = true;
    }
    const dx = state.x - x,
      dy = state.y - y;
    // A braking boot can lag behind by a full stride. Once the ankle is
    // outside comfortable reach or the player is at rest, bring one boot
    // at a time under the pelvis instead of dragging both into idle.
    if (
      boot &&
      canSettle &&
      dx * dx + dy * dy > 0.001 &&
      (weight < 0.05 || Math.hypot(a.x - state.x, a.y - state.y) > 0.43)
    )
      state.settle = bootTime;
    const reach = (boot ? 0.56 : 0.112) * a.scale;
    const k = Math.min(1, reach / Math.max(0.00001, Math.hypot(dx, dy)));
    state.dx = dx * k;
    state.dy = dy * k;
    state.x = x + state.dx;
    state.y = y + state.dy;
  } else {
    if (state.contact) {
      state.reverse = reverse;
      // On acceleration the nominal stride may have grown considerably
      // since the last frame. Depart from the actual world anchor.
      if (boot) {
        state.dx = state.x - x;
        state.dy = state.y - y;
      }
    }
    state.contact = false;
    state.settle = undefined;
  }
  const phase = swing > 0 && state.reverse ? 1 - swing : swing;
  let k = (boot ? 1 : smooth(weight / 0.62)) * (1 - smooth(phase / 0.63));
  if (boot && state.settle !== undefined) {
    const progress = smooth((bootTime - state.settle) / 0.19);
    lift = 0.065 * Math.sin(Math.PI * progress);
    k = 1 - progress;
    if (progress === 1) {
      state.contact = true;
      state.x = x;
      state.y = y;
      state.settle = state.reverse = undefined;
      state.dx = state.dy = 0;
    }
  }
  const dx = state.dx * k,
    dy = state.dy * k;
  // Use the same step tolerance as the player controller on dry ground.
  const maxRise = boot ? 0.16 : 0.12;
  const h = a.floor
    ? (a.floor(x + dx, y + dy) - a.floor(a.x, a.y)) / a.scale
    : 0;
  return {
    right: right + (dx * c + dy * s) / (a.scale * a.width),
    forward: forward + (dy * c - dx * s) / a.scale,
    ground: lift + Math.max(-maxRise, Math.min(maxRise, h)),
  };
}

export function supports(count: number) {
  const feet = Array.from({ length: count }, anchor);
  let owner = -1,
    last = -1,
    yaw = 0,
    x = 0,
    y = 0;
  return (
    id: number,
    time: number,
    pose: { x: number; y: number; yaw?: number },
  ) => {
    if (
      owner !== id ||
      time < last ||
      time - last > 0.25 ||
      Math.hypot(x - pose.x, y - pose.y) > 0.85
    ) {
      for (const foot of feet) {
        foot.contact = false;
        foot.reverse = undefined;
        foot.turnRate = 0;
        foot.settle = undefined;
        foot.dx = foot.dy = 0;
      }
    } else if (pose.yaw !== undefined && time > last) {
      const dt = time - last,
        delta = pose.yaw - yaw;
      const rate = Math.atan2(Math.sin(delta), Math.cos(delta)) / dt;
      const blend = 1 - Math.exp(-dt * 18);
      for (const foot of feet) foot.turnRate += (rate - foot.turnRate) * blend;
    }
    yaw = pose.yaw ?? 0;
    owner = id;
    last = time;
    x = pose.x;
    y = pose.y;
    return feet;
  };
}
