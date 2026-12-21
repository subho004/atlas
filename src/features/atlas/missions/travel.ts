import { z } from "zod";
import type { Evidence } from "./events";
import type { Mission } from "./types";

// The travel label describes the whole run. It never unlocks an objective.
export const travelLabel = z.enum([
  "Visits only",
  "Continuous walk",
  "Free flight",
  "Mixed travel",
  "Assisted",
  "Resumed",
]);
type Travel = z.infer<typeof travelLabel>;

export function recordsTravel(m: Mission) {
  return m.steps.some((step) => step.any.some((r) => r.event === "visit"));
}

export function travelAfter(current: Travel, e: Evidence): Travel {
  if (e.event === "relocate" && e.value === "jump") return "Assisted";
  if (current === "Assisted" || current === "Resumed") return current;
  if (
    e.event === "relocate" ||
    e.event === "board" ||
    e.event === "rideDistance" ||
    e.event === "swim"
  )
    return "Mixed travel";
  if (e.event !== "fly" && !(e.event === "walk" && e.amount)) return current;
  const next = e.event === "walk" ? "Continuous walk" : "Free flight";
  return current === "Visits only" || current === next ? next : "Mixed travel";
}
