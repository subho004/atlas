import { angle, at } from "./network";
import type { Rider } from "./routing";

// The simulation reserves the original swept chords. At display rate
// interpolate the connector tangent instead of pulsing the steering rack
// at each knot. Limit displacement of the outermost corner to 20 cm.
export function steeringYaw(
  a: Rider,
  alpha: number,
  yaw: number,
  last: number,
  dt: number,
) {
  if (dt < 0 || dt > 0.25) return yaw;
  if (!a.edge.headings && last === yaw) return yaw;
  const target = a.edge.headings
    ? at(
        a.edge,
        a.s - (1 - alpha) * Math.hypot(a.x - a.oldX, a.y - a.oldY),
        true,
      ).yaw
    : yaw;
  const filtered = last + angle(target - last) * -Math.expm1(-13 * dt);
  const cap = 0.4 / Math.hypot(a.length, a.width);
  return yaw + Math.max(-cap, Math.min(cap, angle(filtered - yaw)));
}
