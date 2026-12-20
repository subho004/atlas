import { timetable } from "./rail-timetable";
import type { Profile } from "./types";

const dayMs = 86400000;
const istOffset = 19800000;
const firstDay = Date.parse("2025-08-11T00:00+05:30");
export const dwellSeconds = 24;
export const stopInterval = 130;
// Track 0 heads southeast to Bommasandra. Track 1 goes to RV Road.
const firstStop = [630, 1230] as const;
export type Direction = 0 | 1;

function dates(year: number, days: number[]) {
  return days.map(
    (day) => Date.UTC(year, Math.floor(day / 100) - 1, day % 100) - istOffset,
  );
}

const holidays = new Set([
  ...dates(
    2026,
    [
      115, 126, 319, 321, 331, 403, 414, 420, 501, 528, 626, 815, 826, 914,
      1002, 1020, 1021, 1110, 1127, 1225,
    ],
  ),
  ...dates(
    2027,
    [
      115, 126, 306, 310, 326, 407, 414, 501, 517, 616, 904, 929, 1002, 1015,
      1028, 1030, 1101, 1116,
    ],
  ),
]);

export function railTime(ms: number) {
  return new Date(ms + istOffset).toISOString().slice(11, 19);
}

function schedule(origin: number, profile: Profile) {
  if (origin === firstDay) return timetable.Opening;
  const day = new Date(origin + istOffset).getUTCDay();
  if (profile === "Holiday" || (profile === "Calendar" && holidays.has(origin)))
    return timetable.Saturday;
  if (profile !== "Weekday") {
    if (day === 0) return timetable.Sunday;
    if (day === 6 || profile === "Weekend") return timetable.Saturday;
  }
  return day === 1 ? timetable.Monday : timetable.Weekday;
}

export function railService(ms: number, profile: Profile) {
  // Keep the 23:55 departure on its original service day past midnight.
  if (ms < firstDay) return;
  const serviceDay = Math.floor((ms + istOffset - 3600000) / dayMs);
  const origin = Math.max(firstDay, serviceDay * dayMs - istOffset);
  return { origin, trips: schedule(origin, profile) };
}

type Service = NonNullable<ReturnType<typeof railService>>;

function nextIndex(trips: readonly number[], seconds: number) {
  let lo = 0,
    hi = trips.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (trips[mid] < seconds) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

// Time since the latest train entered this end of the mapped viaduct.
export function trainAge(
  service: Service,
  ms: number,
  direction: Direction,
  lead: number,
) {
  const trips = service.trips[direction];
  const fromEntry = (ms - service.origin) / 1000 - firstStop[direction] + lead;
  const i = nextIndex(trips, fromEntry);
  return i ? fromEntry - trips[i - 1] : undefined;
}

function nextCall(
  service: Service,
  ms: number,
  profile: Profile,
  direction: Direction,
  stop: number,
) {
  const offset = firstStop[direction] + stop * stopInterval;
  const trips = service.trips[direction];
  const i = nextIndex(trips, (ms - service.origin) / 1000 - offset);
  const departure =
    i < trips.length
      ? service.origin + (trips[i] + offset) * 1000
      : service.origin +
        dayMs +
        (schedule(service.origin + dayMs, profile)[direction][0] + offset) *
          1000;
  return {
    time: railTime(departure),
    tomorrow:
      Math.floor((departure + istOffset) / dayMs) >
      Math.floor((ms + istOffset) / dayMs),
    boarding: departure - ms <= dwellSeconds * 1000,
  };
}

export function departures(ms: number, profile: Profile) {
  const service = railService(ms, profile);
  if (!service) return;
  return ["Bommanahalli", "Hongasandra"].map((station, i) => ({
    station,
    calls: [
      nextCall(service, ms, profile, 0, i),
      nextCall(service, ms, profile, 1, 1 - i),
    ],
  }));
}

// Anchor the full Yellow Line diagram to the two district departure times.
// Distribute the approach time across the preceding station intervals.
export function yellowOffset(direction: Direction, index: number) {
  const approach = direction === 0 ? 5 : 9;
  return (
    firstStop[direction] * Math.min(1, index / approach) +
    Math.max(0, index - approach) * stopInterval
  );
}
