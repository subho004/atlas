import sites from "../../../pipeline/construction-sites.json";
// Local metres from the south gate. The two pads are fictional and
// intentionally absent from place search and the transport network.
export const yards = sites;
export type Yard = (typeof yards)[number];
export const phases = [
  "Foundation",
  "Concrete frame",
  "Exterior finish",
  "Completed building",
];
export const viewpoints = yards.map(({ name, x, y }) => ({
  name,
  x: x + 7,
  y: y - 12,
  bearing: 343,
  pitch: 14,
}));
export const perimeter = yards.map(({ x, y }) => ({
  ring: [
    [x - 20, y],
    [x + 9, y],
    [x + 9, y - 2.7],
    [x + 15, y - 2.7],
    [x + 15, y],
    [x + 20, y],
    [x + 20, y + 34],
    [x - 20, y + 34],
  ],
  height: 27.6,
}));
export function shift(site: Yard, ms: number) {
  const local = new Date(ms + 19800000);
  const days = Math.floor(
    (local.getTime() - Date.parse(site.start)) / 86400000,
  );
  const phase = Math.min(3, Math.max(0, Math.floor(days / 90)));
  const hour = local.getUTCHours();
  const working =
    days >= 0 &&
    phase < 3 &&
    hour >= 8 &&
    hour < 18 &&
    hour !== 13 &&
    local.getUTCDay() !== 0;
  return { phase, working, preview: days < 0 };
}
function ease(t: number, start: number, end: number) {
  const f = Math.max(0, Math.min(1, (t - start) / (end - start)));
  return f * f * (3 - 2 * f);
}
export function liftCycle(seconds: number, phase: number) {
  const t = seconds % 96;
  const turn = ease(t, 20, 37) - ease(t, 63, 80);
  const angle = Math.atan2(-8.5, -4) * turn;
  const radius = 6 + (Math.hypot(8.5, 4) - 6) * turn;
  const top = [0.2, 9.8, 13, 13][phase];
  const z =
    18 * (ease(t, 4, 20) - ease(t, 80, 96)) -
    (18 - top) * (ease(t, 37, 52) - ease(t, 55, 63));
  return {
    angle,
    x: -5 + Math.cos(angle) * radius,
    y: 24 + Math.sin(angle) * radius,
    z,
  };
}
export function delivery(seconds: number) {
  const t = seconds % 76;
  // Reverse into the marked receiving lane and drive forward back to the gate.
  return 0.9 + 19 * (ease(t, 6, 26) - ease(t, 48, 68));
}
export function patrol(seconds: number, id: number) {
  const length = [15, 14, 9][id];
  const duration = length / (1.17 - id * 0.08);
  const half = duration + 6;
  const t = (seconds + id * 5.7) % (2 * half);
  const back = t >= half;
  const elapsed = t % half;
  const f = ease(elapsed, 0, duration);
  const distance = length * (back ? 1 - f : f);
  const speed =
    elapsed >= duration
      ? 0
      : (6 * length * elapsed * (duration - elapsed)) / duration ** 3;
  const turn = ease(elapsed, duration + 4, half);
  const yaw = (back ? 1 - turn : turn) * Math.PI;
  return {
    travel: back ? length - distance : distance,
    distance,
    speed,
    yaw,
    working: elapsed > duration && elapsed < duration + 4,
  };
}
