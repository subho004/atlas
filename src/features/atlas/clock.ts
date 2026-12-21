export const rates = [0, 1, 60, 600, 3600] as const;
type Rate = (typeof rates)[number];
export const lastInstant = Date.parse("2101-01-01T00:00:00+05:30") - 1;

export type Clock = { instant: number; started: number; rate: Rate } | null;

// The system clock owns Live. A custom clock measures real elapsed time from
// one anchor, independently of frame rate and the capped physics timestep.
export function clockTime(clock: Clock, tick: number, wall: number) {
  if (!clock) return wall;
  const elapsed = Math.max(0, tick - clock.started);
  return Math.min(
    lastInstant,
    clock.instant + Math.floor(elapsed * clock.rate),
  );
}

export function atRate(clock: Clock, rate: Rate, tick: number, wall: number) {
  const instant = clockTime(clock, tick, wall);
  return { instant, started: tick, rate: instant === lastInstant ? 0 : rate };
}

// Interpret the browser's civil date and time on the Bengaluru clock, so
// daylight, timetable and local day all refer to the same simulated instant.
export function browserTime(
  wall = Date.now(),
  offset = new Date(wall).getTimezoneOffset(),
) {
  return wall - (offset + 330) * 60000;
}
