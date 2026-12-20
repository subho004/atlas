import { isAnimal, animalPace } from "./animals";
import type { Rider } from "./routing";
import { distance } from "./network";
import { random, type Plan } from "./schedule";
import type { Point } from "./types";

const clamp = (v: number, min: number, max: number) =>
  Math.min(max, Math.max(min, v));
function ease(value = 0, target: number, rate: number, dt: number) {
  return value + (target - value) * (1 - Math.exp(-dt * rate));
}

// Read the same neighbourhood as avoidance. Return a preference only.
// Neither a social cue nor a startled animal can override a speed limit.
export function respond(
  a: Rider,
  others: Rider[],
  player: Point | undefined,
  plan: Plan,
  dt: number,
) {
  const animal = isAnimal(a.kind);
  const crossing =
    a.edge.kind === 2 || (a.target?.kind === 2 && a.edge.length - a.s < 1.4);
  const x = Math.cos(a.yaw),
    y = Math.sin(a.yaw);
  let companion: Rider | undefined,
    gap = 7,
    along = 0;
  let focus: Point | undefined,
    interest = 0,
    danger = 0;
  if (player) {
    const d = Math.hypot(player.x - a.x, player.y - a.y);
    if (d < 3.2) {
      focus = player;
      interest = 1 - d / 3.2;
      if (animal) danger = clamp((2.1 - d) * 0.69, 0, 1);
    }
  }
  for (const b of others) {
    const dx = b.x - a.x,
      dy = b.y - a.y,
      d2 = dx * dx + dy * dy;
    if (d2 > 144) continue;
    const forward = dy * x - dx * y;
    let salience = 0;
    if (b.motor) {
      if (b.speed < 0.65 || (!crossing && !animal && d2 > 26)) continue;
      // Closest point on the relative velocity ray. An engine receding
      // down the street should not startle everyone along the block.
      const vx = -Math.sin(b.yaw) * b.speed + y * a.speed;
      const vy = Math.cos(b.yaw) * b.speed - x * a.speed;
      const t = -(dx * vx + dy * vy) / Math.max(0.01, vx * vx + vy * vy);
      if (t < 0 || t > 2.1) continue;
      const clearance =
        Math.hypot(dx + t * vx, dy + t * vy) - 0.5 * (a.width + b.width);
      salience = clamp((4 - clearance) * 0.36, 0, 1) * (1.25 - 0.34 * t);
      if (animal) danger = Math.max(danger, clamp(salience, 0, 1));
    } else if (a.group && a.group === b.group && d2 < gap * gap) {
      companion = b;
      gap = Math.sqrt(d2);
      along = forward;
      continue;
    } else if (d2 < 10 && (animal || isAnimal(b.kind))) {
      const d = Math.sqrt(d2);
      salience = 0.63 - 0.19 * d;
      if (a.kind === "cat" && b.kind === "dog")
        danger = Math.max(danger, 1 - d / 3.2);
      if (animal && b.speed > 2) danger = Math.max(danger, salience);
    }
    if (salience > interest && (animal || forward > -0.6)) {
      interest = salience;
      focus = b;
    }
  }

  let pace = 1,
    speech = 0,
    checking = 0,
    rest = 0;
  a.abreast = false;
  if (companion && !crossing) {
    // A companion already across the road can wait on the far pavement.
    if (
      !a.pass &&
      !companion.pass &&
      gap > 1.5 &&
      Math.cos(companion.yaw - a.yaw) > 0.55
    ) {
      pace =
        along > 0
          ? Math.min(1.23, 1 + 0.12 * (gap - 1.5))
          : Math.max(
              companion.kind === "child" ? 0.25 : 0.52,
              1 - 0.24 * (gap - 1.5),
            );
    }
    // The second walker closes the gap only after moving to the clear
    // shoulder. Give up the borrowed half before meeting a queue or turn.
    if (
      a.member === 1 &&
      companion.member === 0 &&
      !a.seated &&
      a.edge === companion.edge &&
      a.edge.kind === 1 &&
      a.edge.width >= 1.72 &&
      a.edge.id >= 0 &&
      gap < 2.8 &&
      !a.pass &&
      !companion.pass &&
      a.s > 0.9 &&
      a.edge.length - a.s > 5 &&
      a.escapeUntil < a.s &&
      (!player || (player.x - a.x) ** 2 + (player.y - a.y) ** 2 > 6 ** 2) &&
      !others.some(
        (b) =>
          b.group !== a.group && (b.x - a.x) ** 2 + (b.y - a.y) ** 2 < 5.5 ** 2,
      )
    ) {
      a.abreast = true;
      if (a.lateral < -0.29)
        pace = clamp(1 + (along - 0.18) * 0.51, 0.77, 1.24);
    } else if (a.member === 1 && a.lateral < 0 && along < 0.75 && !a.pass) {
      pace = 0.57;
    }
    if (gap < 2.65 && interest < 0.48) {
      const time = a.life + random(a.group) * 17;
      const turn = Math.floor(time / 2.8);
      const beat = time - turn * 2.8;
      if (random(a.group + turn) > 0.22 && beat < 2.4) {
        focus = companion;
        if (
          a.id < companion.id === (turn % 2 === 0) &&
          beat > 0.19 &&
          beat < 2.12
        )
          speech = 1;
      }
    }
  }
  if (
    !crossing &&
    !animal &&
    !a.group &&
    (a.seated || a.pause > 0.48) &&
    a.speed < 0.24 &&
    interest < 0.42 &&
    a.kind !== "child"
  ) {
    const choice = a.seated
      ? random(a.seed + Math.floor(a.life / 6.1))
      : random(a.seed + 97 * a.stops);
    if (
      !plan.rain &&
      (a.kind === "delivery" || (a.kind !== "runner" && choice < 0.44))
    )
      checking = 1;
    else if (
      (!a.seated && a.kind === "runner") ||
      a.kind === "service" ||
      (a.edge.kind === 3 && choice > 0.86)
    )
      rest = 0.44;
  }
  if (
    (a.kind === "dog" || a.kind === "cat") &&
    !crossing &&
    a.edge.kind === 1 &&
    !plan.rain &&
    a.speed < 0.18 &&
    danger < 0.1 &&
    animalPace(a.kind, a.life, a.seed) === 0 &&
    a.edge.length - a.s > 1.5
  )
    rest = 1;
  const visit =
    a.visit?.stay === 0 && !crossing && a.speed < 0.2 ? a.visit : undefined;
  const activity = visit?.activity;
  const elapsed = visit ? visit.until - a.life : 0;
  let hailing = false;
  if (visit && interest < 0.48) {
    if (visit.partner) {
      focus = others.find((b) => b.id === visit.partner);
      speech =
        focus && a.id < visit.partner === (Math.floor(elapsed / 1.75) % 2 === 0)
          ? 1
          : 0;
    } else if (activity === "auto" || activity === "bus") {
      focus =
        others.find(
          (b) =>
            b.motor &&
            (activity === "auto"
              ? b.kind === "auto" || b.kind === "eauto"
              : b.kind === "bus" || b.kind === "ebus") &&
            distance(a, b) < 11,
        ) ?? visit.focus;
      hailing = activity === "auto" && !!focus;
    } else focus = visit.focus;
    if (activity === "photo") checking = 1;
    else if (
      activity === "shop" ||
      activity === "metro" ||
      activity === "rail" ||
      activity === "bus"
    )
      checking =
        elapsed > 1 && Math.sin(elapsed * 0.93 + a.seed) > 0.15 ? 1 : 0;
  }
  a.cameraLift = ease(a.cameraLift, activity === "photo" ? checking : 0, 4, dt);
  a.stretch = ease(
    a.stretch,
    activity === "stretch" ? 0.8 + 0.18 * Math.sin(elapsed * 1.7) : 0,
    3,
    dt,
  );
  a.hail = ease(a.hail, hailing && elapsed > 1 ? 1 : 0, 5, dt);
  // Follow the driver actually limiting the last step, including a stopped
  // vehicle astride the stripe. As the gap opens, sight the opposite kerb.
  if (crossing && !animal) {
    const blocking =
      a.yieldingTo === undefined
        ? undefined
        : others.find((b) => b.motor && b.id === a.yieldingTo);
    if (blocking) focus = blocking;
    else if (!focus && a.edge.kind === 2) {
      const [x, y] = a.edge.line[a.edge.line.length - 1];
      if ((x - a.x) ** 2 + (y - a.y) ** 2 > 1) focus = { x, y };
    }
  }
  let look = 0;
  if (focus) {
    const dx = focus.x - a.x,
      dy = focus.y - a.y;
    const side = -(dx * x + dy * y);
    const forward = dy * x - dx * y;
    // Behind the shoulder, pick one side consistently even on a straight path.
    const signed =
      forward < 0 && Math.abs(side) < 0.14 ? (a.seed % 2 ? 0.14 : -0.14) : side;
    const limit = a.speed < 0.25 ? 1.09 : animal ? 0.76 : 0.66;
    look = clamp(Math.atan2(signed, forward), -limit, limit);
  }
  a.attention = ease(a.attention, look, focus ? 5.5 : 3.7, dt);
  a.checking = ease(a.checking, checking, 5, dt);
  a.talk = ease(a.talk, speech, 7, dt);
  a.rest = ease(a.rest, rest, animal && rest === 0 ? 7 : 4.8, dt);
  a.alert = ease(a.alert, danger, danger ? 8 : 1.8, dt);
  if (a.alert < 0.001) a.alert = 0;
  if (animal && !crossing) {
    const gain = a.kind === "cat" ? 0.9 : a.kind === "dog" ? 0.46 : 0.16;
    pace += a.alert * gain;
  }
  return pace;
}
