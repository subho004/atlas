// Opening and closing are inferred local wall-clock times shared with the
// street simulation. Only the visual controller slews after manual time jumps.
const start = 8.5;
const end = 21.5;
const lead = 4 / 60;
export const shopsOpen = (hour: number) => hour >= start && hour < end;
export function shopFraction(hour: number) {
  return Math.min(
    1,
    Math.max(0, 1 + Math.min(hour - start, end - hour) / lead),
  );
}
export function openingMotion() {
  let position: number | undefined;
  return (hour: number, dt: number) => {
    const target = shopFraction(hour);
    if (position === undefined) position = target;
    const travel = Math.min(0.1, Math.max(0, dt)) / 3.4;
    position += Math.max(-travel, Math.min(travel, target - position));
    return position * position * (3 - 2 * position);
  };
}
export const shopOpening = "u_open";
