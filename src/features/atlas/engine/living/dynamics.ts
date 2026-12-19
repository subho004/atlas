import type { Edge } from "./network";
import type { Rider } from "./routing";

// Inferred urban loads. The stiffness is the sum across all wheels. Power
// available for normal traffic excludes resistance and unused pedal travel.
// kg, m, kN/m, damping ratio, kW, then driver requests in m/s².
function tune(
  mass: number,
  cg: number,
  stiffness: number,
  damping: number,
  power: number,
  accel: number,
  decel: number,
  corner: number,
) {
  const omega = Math.sqrt((1000 * stiffness) / mass);
  const base = { mass, cg, omega, damping, power: power * 1000 };
  return {
    dry: Object.freeze({ ...base, accel, decel, corner, grip: 0.78 }),
    wet: Object.freeze({
      ...base,
      accel: accel * 0.8,
      decel: decel * 0.67,
      corner: corner * 0.68,
      grip: 0.49,
    }),
  };
}

const standard = tune(1230, 0.55, 110, 0.64, 18, 1.75, 5.2, 3.05);
const trims = new Map([
  ["hatch", tune(1080, 0.53, 94, 0.67, 15, 1.8, 5.2, 3.1)],
  ["compact", tune(1120, 0.54, 109, 0.65, 17, 1.75, 5.2, 3.1)],
  ["taxi", standard],
  ["sedan", tune(1370, 0.53, 121, 0.61, 22, 1.89, 5.3, 3.1)],
  ["cab", tune(1390, 0.56, 113, 0.64, 19, 1.68, 5.1, 2.85)],
  ["ev", tune(1570, 0.49, 164, 0.72, 27, 2.08, 5.3, 3.1)],
  ["cityev", tune(1330, 0.48, 133, 0.75, 22, 2, 5.2, 3.1)],
  ["suv", tune(1840, 0.68, 153, 0.65, 25, 1.71, 5, 2.65)],
  ["tallboy", tune(1070, 0.63, 92, 0.61, 13, 1.62, 4.95, 2.55)],
  ["mpv", tune(1790, 0.64, 138, 0.62, 21, 1.52, 4.9, 2.55)],
  ["crossover", tune(1440, 0.61, 134, 0.65, 21, 1.78, 5.1, 2.9)],
  ["offroad", tune(2010, 0.76, 168, 0.58, 24, 1.53, 4.8, 2.48)],
  ["bike", tune(212, 0.71, 31, 0.7, 4.2, 2.05, 4.9, 3.2)],
  ["sport", tune(241, 0.68, 50, 0.76, 7, 2.4, 5.35, 3.55)],
  ["commuter", tune(191, 0.69, 26, 0.68, 3.4, 2, 4.8, 3.15)],
  ["roadster", tune(272, 0.68, 42, 0.7, 5, 2.18, 5.1, 3.25)],
  ["courier", tune(225, 0.74, 30, 0.7, 3.8, 1.92, 4.7, 3.0)],
  ["scooter", tune(186, 0.63, 25, 0.72, 3.1, 1.9, 4.6, 2.95)],
  ["retro", tune(197, 0.66, 23, 0.7, 2.8, 1.8, 4.55, 2.8)],
  ["stepthrough", tune(177, 0.61, 24, 0.73, 2.8, 1.92, 4.7, 3)],
  ["electric", tune(195, 0.59, 28, 0.74, 3.6, 2.1, 4.75, 3.1)],
  ["esport", tune(203, 0.6, 33, 0.76, 4.2, 2.24, 4.95, 3.25)],
  ["auto", tune(545, 0.65, 45, 0.59, 6.1, 1.51, 4.5, 2.16)],
  ["eauto", tune(604, 0.59, 54, 0.65, 7.2, 1.64, 4.65, 2.32)],
  ["cargo", tune(780, 0.77, 67, 0.56, 7, 1.3, 4.1, 1.9)],
  ["carrier", tune(847, 0.7, 75, 0.61, 7.4, 1.33, 4.2, 1.95)],
  ["bus", tune(13000, 1.11, 733, 0.69, 92, 1.05, 3.8, 1.7)],
  ["airport", tune(14600, 1.17, 804, 0.7, 102, 1.01, 3.8, 1.65)],
  ["ebus", tune(15100, 1.05, 895, 0.75, 125, 1.2, 4, 1.85)],
  ["school", tune(5400, 1.02, 406, 0.68, 42, 1.13, 4.05, 1.8)],
  ["van", tune(1880, 0.74, 155, 0.63, 22, 1.51, 4.8, 2.42)],
  ["utility", tune(2620, 0.79, 220, 0.68, 28, 1.42, 4.55, 2.18)],
  ["ambulance", tune(2840, 0.79, 242, 0.74, 41, 1.74, 4.8, 2.35)],
  ["pickup", tune(2540, 0.78, 233, 0.65, 30, 1.45, 4.55, 2.28)],
  ["minitruck", tune(1680, 0.77, 142, 0.59, 13, 1.36, 4.32, 2.1)],
  ["truck", tune(8400, 1.06, 526, 0.6, 56, 1.03, 3.9, 1.8)],
  ["waste", tune(6370, 0.99, 474, 0.58, 41, 0.94, 3.78, 1.8)],
  ["tanker", tune(10600, 1.2, 631, 0.56, 65, 0.88, 3.62, 1.52)],
  ["tipper", tune(9600, 1.08, 626, 0.59, 64, 0.99, 3.74, 1.71)],
]);

export function driverLimits(kind: string, rain: boolean) {
  const spec = trims.get(kind) ?? standard;
  return rain ? spec.wet : spec.dry;
}

// Connectors are immutable and discarded with the route. The maximum
// tangent change per metre also catches S bends with zero net turn.
const curves = new WeakMap<Edge, number>();
function curvature(link: Edge) {
  const cached = curves.get(link);
  if (cached !== undefined) return cached;
  const { headings, ends } = link;
  let peak = 0;
  if (headings)
    for (let i = 1; i < headings.length; i++)
      peak = Math.max(
        peak,
        Math.abs(headings[i] - headings[i - 1]) /
          Math.max(0.001, ends[i] - ends[i - 1]),
      );
  curves.set(link, peak);
  return peak;
}

type Driver = Pick<
  Rider,
  "kind" | "edge" | "s" | "link" | "target" | "turn" | "speed"
>;
export function cornerSpeed(a: Driver, rain: boolean) {
  const left = a.edge.id < 0 ? 0 : Math.max(0, a.edge.length - a.s);
  const tune = driverLimits(a.kind, rain);
  // Reserve service braking for following traffic and crossing conflicts.
  const approach = 2 * Math.min(2.4, tune.decel * 0.6) * left;
  if (!a.target) return Math.sqrt(approach);
  if (approach > 9 * 9) return Infinity;
  const curve = a.link?.headings
    ? curvature(a.link)
    : Math.abs(a.turn) / Math.max(1, a.link?.length ?? 0);
  // Below walking pace, keep edging through short, poorly sampled joins.
  const apex2 = Math.max(
    1,
    Math.min(4.5 ** 2, tune.corner / Math.max(0.001, curve)),
  );
  return Math.sqrt(approach + apex2);
}

export function driveRate(a: Driver, target: number, rain: boolean) {
  const tune = driverLimits(a.kind, rain);
  const braking = target < a.speed;
  const requested = braking
    ? tune.decel
    : Math.min(tune.accel, tune.power / (tune.mass * Math.max(1, a.speed)));
  if (!a.edge.headings) return requested;
  // Combined tyre force budget. Under a pre-existing overspeed condition
  // prioritise recovering brake authority over demanding more side force.
  const grip = tune.grip * 9.81;
  const side = Math.min(0.91 * grip, curvature(a.edge) * a.speed * a.speed);
  return Math.min(requested, Math.sqrt(grip * grip - side * side));
}

// Closed-form underdamped response over a display interval. Each slot
// stores one relative displacement and one absolute velocity per mode.
// The support plane can move at constant speed throughout the interval.
export function spring() {
  let offset = 0,
    velocity = 0;
  return (
    target: number,
    dt: number,
    omega: number,
    damping: number,
    baseSpeed = 0,
  ) => {
    if (!dt) {
      velocity = baseSpeed;
      offset = target;
      return offset;
    }
    const drag = omega * damping;
    const frequency = omega * Math.sqrt(1 - damping * damping);
    const decay = Math.exp(-drag * dt);
    const c = Math.cos(frequency * dt) * decay;
    const s = (Math.sin(frequency * dt) * decay) / frequency;
    const q = offset - target,
      v = velocity - baseSpeed;
    offset = target + q * c + (v + drag * q) * s;
    velocity = baseSpeed + v * c - (drag * v + omega * omega * q) * s;
    return offset;
  };
}
