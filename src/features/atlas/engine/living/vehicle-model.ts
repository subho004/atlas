import { random, type Plan } from "./schedule";

// First select the trip (public service, hire, delivery, private, etc.).
// Sample a body separately so changing the paint or the LOD cannot change it.
export function vehicleModel(
  role: string,
  plan: Plan,
  zone: number,
  width: number,
  seed: number,
) {
  const pick = random(seed + 2587);
  const busy = plan.rush || zone === 2;
  switch (role) {
    case "bike":
      if (pick < (busy ? 0.55 : 0.39)) return "commuter";
      if (pick < 0.72) return "bike";
      return pick < 0.88 ? "roadster" : "sport";
    case "scooter":
      return pick < 0.45 ? "stepthrough" : pick < 0.85 ? "scooter" : "retro";
    case "electric":
      return pick < (busy ? 0.6 : 0.43) ? "esport" : "electric";
    case "bus":
      return pick < 0.38 ? "ebus" : "bus";
    case "van":
      if (plan.school && zone === 3) return width >= 8 ? "school" : "van";
      return pick < 0.46 ? "minitruck" : "van";
    case "truck":
      return pick < 0.37 ? "minitruck" : pick < 0.65 ? "pickup" : "truck";
    case "cargo":
      return pick < 0.55 ? "carrier" : "cargo";
    case "taxi":
      return pick < 0.49 ? "cab" : "taxi";
    case "hatch":
      return pick < 0.34 ? "tallboy" : pick < 0.76 ? "compact" : "hatch";
    case "sedan":
      return pick < 0.26 ? "mpv" : pick < 0.46 ? "crossover" : "sedan";
    case "suv":
      return pick < 0.38 ? "crossover" : pick < 0.55 ? "offroad" : "suv";
    case "ev":
      return pick < 0.58 ? "cityev" : "ev";
    default:
      return role;
  }
}
