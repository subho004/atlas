import { random } from "./schedule";

// Each dispatch colour also identifies one channel in the name mask.
export const services = [
  { name: "Swiggy", color: "#FF6719", channel: 1 },
  { name: "Zomato", color: "#EA273D", channel: 2 },
  { name: "Blinkit", color: "#FFD62C", channel: 3 },
  { name: "Zepto", color: "#7025B8", channel: 4 },
] as const;
export const courierKit = (seed: number) =>
  services[Math.floor(random(seed + 1741) * services.length)];
