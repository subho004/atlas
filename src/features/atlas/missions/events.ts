import { signals, type Signal } from "./types";

type Details = {
  tags?: readonly string[];
  value?: string;
  amount?: number;
  x?: number;
  y?: number;
};
export type Evidence = Readonly<
  Details & { event: Signal; at: number; sequence: number }
>;
const listeners = new Set<(signal: Evidence) => void>();
let sequence = 0;
export const options: Partial<Record<Signal, string[]>> = {
  relocate: ["jump", "mode"],
  worksite: ["aerial", "street"],
  streetPerson:
    "casual delivery kurta office runner senior shopper student seated walking group talk checking paused brisk".split(
      " ",
    ),
  streetAnimal: ["dog-moving", "cat-moving", "resting", "alert"],
  streetMotor:
    "scooter motorcycle electric courier taxi freight braking turning moving stopped auto-turn suv hatch sedan".split(
      " ",
    ),
  driving: ["brake", "release", "music", "reroute"],
  mix: ["switch", "favourite", "volume", "ambient", "mute", "unmute"],
  gravity: ["fall", "hover"],
  pace: ["fast", "pause"],
  season: ["Summer", "Winter", "Monsoon", "Post-monsoon"],
  wind: ["calm", "strong"],
  shadows: ["on", "off"],
  traffic: ["bus", "car", "auto", "bike", "other"],
  pedestrian: ["person"],
  bird: ["crow", "pigeon"],
  animal: ["dog", "cat", "goat", "cow"],
  crossing: ["person"],
  yield: ["person", "dog", "cat", "goat", "cow"],
  camera: ["first", "third"],
  time: ["day", "night", "golden"],
  weather: ["Clear", "Cloudy", "Rain", "Haze"],
  activity: ["Weekday", "Weekend", "Holiday", "Calendar"],
  board: ["auto", "car"],
  journey: ["auto", "car"],
  rideDistance: ["auto", "car"],
  exit: ["auto", "car", "interrupted"],
};
export function subscribe(fn: (signal: Evidence) => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
export function emit(event: Signal, details: Details = {}) {
  if (!listeners.size || !Object.hasOwn(signals, event)) return;
  const { value, amount, x, y } = details;
  if (value !== undefined && (typeof value !== "string" || value.length > 240))
    return;
  if (options[event] && !options[event].includes(value ?? "")) return;
  if (amount !== undefined && (!Number.isFinite(amount) || amount < 0)) return;
  if (
    ["walk", "listen", "fly", "journey", "rideDistance"].includes(event) &&
    amount === undefined
  )
    return;
  if ((event === "destination" || event === "dropoff") && !value?.trim())
    return;
  if (event === "dropoff" && (!amount || amount < 7.99)) return;
  if (event === "journey" && (amount ?? 0) < 25) return;
  if (event === "visit" && (!Number.isFinite(x) || !Number.isFinite(y))) return;
  const evidence = Object.freeze({
    event,
    tags: details.tags,
    value,
    amount,
    x,
    y,
    at: performance.now(),
    sequence: ++sequence,
  });
  for (const fn of listeners) fn(evidence);
}
