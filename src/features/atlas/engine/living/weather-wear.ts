import { isAnimal } from "./animals";
import { random } from "./schedule";

// Couriers and milk or newspaper rounds keep both hands on the job.
const working = ["delivery", "milk", "newspaper"];
const wool = [
  "#7A2E3A",
  "#2F4A6D",
  "#3E5C45",
  "#8A5A2B",
  "#54406B",
  "#4A4F57",
  "#9C4A2F",
];
export const canopies = [
  "#1F2630",
  "#24507A",
  "#8E2F3C",
  "#2E6B57",
  "#C9962F",
] as const;

export function carriesUmbrella(seed: number, kind: string) {
  if (isAnimal(kind) || working.includes(kind)) return false;
  if (kind === "runner" || kind === "child") return false;
  return kind === "rain" || random(seed + 611) < 0.62;
}
/** Caught in the rain with nothing to hold over their head. */
export function caughtOut(seed: number, kind: string) {
  if (isAnimal(kind) || working.includes(kind)) return false;
  return !carriesUmbrella(seed, kind);
}
/** -1 holds the umbrella on the left, 1 on the right. */
export function umbrellaHand(seed: number, profile: string): -1 | 1 {
  // The shopper's bag already fills the right hand.
  if (profile === "shopper") return -1;
  return random(seed + 619) < 0.5 ? -1 : 1;
}
export function woolColour(seed: number) {
  return wool[Math.floor(random(seed + 613) * wool.length)];
}
export function canopyIndex(seed: number) {
  return Math.floor(random(seed + 617) * canopies.length);
}
