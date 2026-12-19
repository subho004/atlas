import { signals, type Signal } from "./types";

type Details = { value?: string; amount?: number; x?: number; y?: number };
export type Evidence = Readonly<
  Details & { event: Signal; at: number; sequence: number }
>;
const listeners = new Set<(signal: Evidence) => void>();
let sequence = 0;
const options: Partial<Record<Signal, string[]>> = {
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
    value,
    amount,
    x,
    y,
    at: performance.now(),
    sequence: ++sequence,
  });
  for (const fn of listeners) fn(evidence);
}
