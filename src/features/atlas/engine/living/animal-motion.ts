import { angle, at } from "./network";
import type { Rider } from "./routing";
import type { Point } from "./types";

// Rotate around the stance before leaving a dead end or taking a sharp turn.
// Keep checking the swept body against the same neighbours as a forward step.
export function steerAnimal(
  a: Rider,
  step: number,
  allowed: (p: Point, yaw: number, rider: Rider) => boolean,
) {
  const desired = at(a.edge, a.s + step).yaw;
  const delta = angle(desired - a.yaw);
  const rate = a.kind === "cow" ? 0.078 : a.kind === "goat" ? 0.122 : 0.16;
  const yaw = angle(a.yaw + Math.max(-rate, Math.min(rate, delta)));
  if (Math.abs(delta) > 1.04) {
    if (!allowed(a, yaw, a)) return false;
    a.yaw = yaw;
    const pivot = rate * a.length * 0.29;
    a.speed = pivot * 20;
    a.travel += pivot;
    return true;
  }
  return { step: step * Math.cos(delta), yaw };
}

// A rotating path normal must never drag the animal back around a corner.
// Ease to the centreline near joints and limit each lateral correction.
export function animalPosition(a: Rider, s: number, step: number, yaw: number) {
  const p = at(a.edge, s);
  const side = a.lateral * Math.min(1, s, a.edge.length - s);
  const dx = p.x - a.x + side * Math.cos(p.yaw),
    dy = p.y - a.y + side * Math.sin(p.yaw);
  const u = Math.cos(yaw),
    v = Math.sin(yaw);
  const ahead = Math.max(0, Math.min(step * 1.1, dy * u - dx * v));
  const limit = Math.min(0.032, step * 0.65);
  const across = Math.max(-limit, Math.min(limit, dx * u + dy * v));
  p.x = a.x + across * u - ahead * v;
  p.y = a.y + across * v + ahead * u;
  return p;
}
