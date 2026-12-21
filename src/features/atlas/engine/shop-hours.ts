// Opening and closing are inferred local wall-clock times shared with the
// street simulation. Only the visual controller slews after manual time jumps.
import { isHoliday } from "./living/holidays";
import type { Profile } from "./living/types";

export function dayType(ms: number, profile: Profile) {
  if (profile !== "Calendar") return profile;
  if (isHoliday(ms)) return "Holiday";
  const day = (((Math.floor((ms + 19800000) / 86400000) + 4) % 7) + 7) % 7;
  return day === 0 || day === 6 ? "Weekend" : "Weekday";
}
type Day = ReturnType<typeof dayType>;
function start(day: Day) {
  return day === "Weekday" ? 8.5 : day === "Weekend" ? 9 : 10;
}
function end(day: Day) {
  return day === "Weekend" ? 22 : 21.5;
}
const lead = 4 / 60;
export const shopsOpen = (hour: number, day: Day = "Weekday") =>
  hour >= start(day) && hour < end(day);
export function shopFraction(hour: number, day: Day = "Weekday") {
  return Math.min(
    1,
    Math.max(0, 1 + Math.min(hour - start(day), end(day) - hour) / lead),
  );
}
export function openingMotion() {
  let position: number | undefined;
  return (hour: number, dt: number, day: Day = "Weekday") => {
    const target = shopFraction(hour, day);
    if (position === undefined) position = target;
    const travel = Math.min(0.1, Math.max(0, dt)) / 3.4;
    position += Math.max(-travel, Math.min(travel, target - position));
    return position * position * (3 - 2 * position);
  };
}
export const shopOpening = "u_open";
