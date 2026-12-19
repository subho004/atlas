import { shopsOpen } from "../shop-hours";
import type { Frame } from "./types";
export const zones = [
  "Residential",
  "Shopping",
  "Office",
  "School",
  "Park",
  "Main road",
  "Dining",
];
// Stateless mixing lets each lane and time window have its own random stream.
export function hash(n: number) {
  n = Math.imul(n ^ (n >>> 16), 0x7feb352d);
  n = Math.imul(n ^ (n >>> 15), 0x846ca68b);
  return (n ^ (n >>> 16)) >>> 0;
}
export const random = (n: number) => hash(n) / 4294967296;
export function schedule({
  ms,
  profile,
  rain,
  density,
}: Pick<Frame, "ms" | "profile" | "rain" | "density">) {
  const ist = ms + 19800000;
  const day = new Date(ist).getUTCDay();
  const free =
    profile === "Calendar" ? day === 0 || day === 6 : profile !== "Weekday";
  const holiday = profile === "Holiday";
  const hour = (((ist % 86400000) + 86400000) % 86400000) / 3600000;
  const phase =
    hour < 5 || hour >= 23
      ? 0
      : hour < 7
        ? 1
        : hour < 10
          ? 2
          : hour < 16
            ? 3
            : hour < 19
              ? 4
              : hour < 21.5
                ? 5
                : 6;
  const rush = !free && (phase === 2 || phase === 4);
  const school =
    !free && ((hour >= 7 && hour < 9) || (hour >= 14 && hour < 16.5));
  const shops = shopsOpen(hour);
  const window = Math.floor(ist / 900000);
  const salt = hash(
    window +
      ["Calendar", "Weekday", "Weekend", "Holiday"].indexOf(profile) * 70001,
  );
  return {
    hour,
    phase,
    free,
    holiday,
    rush,
    school,
    shops,
    rain,
    window,
    salt,
    density: density / 100,
    name: [
      "Late night",
      "Dawn",
      free ? "Morning" : "Morning rush",
      "Midday",
      free ? "Afternoon" : "Evening rush",
      "Evening",
      "Night",
    ][phase],
  };
}
export type Plan = ReturnType<typeof schedule>;
export function demand(s: Plan, zone: number, motor: boolean) {
  const { phase: p, free, holiday, rush, school, rain } = s;
  let value = (
    motor
      ? [0.13, 0.42, 0.94, 0.72, 1, 0.81, 0.44]
      : [0.055, 0.41, 0.87, 0.84, 1, 0.84, 0.29]
  )[p];
  if (rush && motor) value *= 1.28;
  if (free && p === 2) value *= 0.72;
  if (zone === 4)
    value *=
      p === 0 || p >= 6
        ? 0.06
        : p === 1 || p === 4
          ? 2.35
          : free
            ? 1.64
            : p === 3
              ? 0.72
              : 1.24;
  if (zone === 5) value *= motor ? 1.64 : 1.12;
  if (zone === 3) value *= school ? 2.1 : free ? 0.48 : 0.77;
  if (zone === 2) value *= free ? 0.45 : rush ? 1.71 : p >= 5 ? 0.54 : 1.16;
  if (zone === 1 || zone === 6)
    value *=
      p === 0
        ? zone === 6
          ? 1.4
          : 0.45
        : p === 1
          ? 0.52
          : (free || p >= 4 ? 1.89 : 1.46) * (holiday ? 1.19 : 1);
  if (zone === 6 && p === 3) value *= 1.25;
  if (zone === 0) value *= motor ? 0.78 : 0.81;
  return (
    value * (rain ? (motor ? 0.95 : zone === 4 ? 0.23 : 0.61) : 1) * s.density
  );
}
function mealtime(s: Plan) {
  return (
    s.shops && (s.hour < 10 || (s.hour >= 12 && s.hour < 15) || s.hour >= 18)
  );
}
export function person(s: Plan, zone: number, seed: number, dining = false) {
  const r = random(seed + 33);
  // An independent draw keeps restaurant pickups possible in rain and rush hour.
  if (s.shops && zone !== 3 && zone !== 4) {
    const meal = mealtime(s);
    const chance =
      dining || zone === 6
        ? meal
          ? 0.28
          : 0.1
        : zone === 1
          ? meal
            ? 0.17
            : 0.08
          : zone === 2 && !s.free && s.hour >= 12 && s.hour < 15
            ? 0.12
            : meal && zone === 0
              ? 0.045
              : 0;
    if (random(seed + 613) < chance) return "delivery";
  }
  if (s.rain && r < 0.24) return "rain";
  if (s.school && zone === 3 && r < 0.68) return r < 0.21 ? "child" : "student";
  if (s.phase === 0)
    return r < 0.5 ? "service" : r < 0.77 ? "delivery" : "casual";
  if (zone === 4 && (s.phase < 3 || s.phase === 4) && r < 0.6)
    return r < 0.33 ? "runner" : "senior";
  if (s.phase === 1 && r < 0.34) return "delivery";
  if ((zone === 2 || s.rush) && !s.free && r < 0.5) return "office";
  if ((zone === 1 || zone === 6) && s.shops && r < 0.43) return "shopper";
  return r < 0.1
    ? "senior"
    : r < 0.2
      ? "service"
      : r < 0.34
        ? "shopper"
        : r < 0.41
          ? "student"
          : r < 0.63
            ? "traditional"
            : r < 0.84
              ? "casual"
              : s.free
                ? "casual"
                : "office";
}
export function vehicle(
  s: Plan,
  width: number,
  airport: number,
  zone: number,
  seed: number,
) {
  const r = random(seed + 8),
    q = random(seed + 9);
  if (width < 5.6) return q < 0.47 ? "bike" : q < 0.85 ? "scooter" : "electric";
  if (width >= 8 && s.hour >= 5.5 && s.hour < 23 && r < 0.105)
    return airport && q < 0.38 ? "airport" : "bus";
  if (width >= 8 && q < 0.11 && !s.rush)
    return s.hour >= 5 && s.hour < 10
      ? "waste"
      : r < 0.23
        ? "tanker"
        : r < 0.44
          ? "tipper"
          : "truck";
  if (width >= 7 && q > 0.988) return r < 0.52 ? "ambulance" : "utility";
  if (width >= 6.8 && s.school && zone === 3 && q < 0.35) return "van";
  if ((s.phase === 3 || s.phase === 1) && r < 0.18)
    return q < 0.45 ? "courier" : q < 0.69 ? "cargo" : "van";
  if (zone === 6 && r < 0.21) return "courier";
  if (r < 0.38 && mealtime(s)) {
    const pickup = zone === 1 || zone === 2 || zone === 6;
    if (random(seed + 614) < (pickup ? 0.28 : 0.11)) return "courier";
  }

  if (r < 0.18) return "bike";
  if (r < 0.38) return q < 0.39 ? "electric" : "scooter";
  if (r < 0.52) return q < 0.33 ? "eauto" : "auto";
  if (r < 0.61 || (s.phase === 0 && q < 0.65)) return "taxi";
  if (r < 0.73) return "hatch";
  if (r < 0.83) return "sedan";
  if (r < 0.89) return "ev";
  if (r < 0.94) return "courier";
  return "suv";
}
export function destination(s: Plan, kind: string, zone: number, seed: number) {
  if (kind === "student" || kind === "child")
    return s.school && s.hour < 10 ? 3 : 0;
  if (kind === "runner" || (kind === "senior" && s.phase < 3)) return 4;
  if (kind === "office" && !s.free) return s.hour < 15 ? 2 : 0;
  if (kind === "courier" || kind === "delivery") {
    if (zone === 6 || zone === 1 || !s.shops)
      return !s.free && s.hour >= 12 && s.hour < 15 && random(seed + 522) < 0.68
        ? 2
        : 0;
    return mealtime(s) && random(seed + 523) < 0.8 ? 6 : 1;
  }
  if (kind === "shopper") return s.phase === 1 ? 0 : s.phase >= 4 ? 6 : 1;
  if (kind === "school" || (kind === "van" && s.school && zone === 3))
    return s.hour < 10 ? 3 : 0;
  if (kind === "bus" || kind === "ebus" || kind === "airport") return 5;
  return random(seed + 34) < 0.44
    ? zone
    : s.rush
      ? s.hour < 12
        ? 2
        : 0
      : s.shops
        ? 1
        : 0;
}
