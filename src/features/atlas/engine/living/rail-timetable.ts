// Terminal departures in seconds from local midnight. Each band includes
// its first train and leaves the boundary train to the next band.
type Band = [hhmm: number, headwayMinutes: number];

function seconds(hhmm: number) {
  return (Math.floor(hhmm / 100) * 60 + (hhmm % 100)) * 60;
}

function departures(last: number, ...bands: Band[]) {
  const trips: number[] = [];
  for (const [i, [from, interval]] of bands.entries()) {
    const until = seconds(bands[i + 1]?.[0] ?? last);
    for (let t = seconds(from); t < until; t += interval * 60) trips.push(t);
  }
  trips.push(seconds(last));
  return trips;
}

const fromRV = departures(
  2355,
  [600, 20],
  [640, 16],
  [656, 11],
  [707, 10],
  [827, 6],
  [903, 5.5],
  [1009, 6],
  [1057, 7],
  [1104, 10],
  [1634, 6],
  [1640, 5.5],
  [1914, 6],
  [2002, 8],
  [2050, 10],
  [2210, 15],
  [2310, 20],
  [2330, 25],
);
const fromBommasandra = departures(
  2242,
  [600, 20],
  [620, 10],
  [750, 6],
  [826, 5.5],
  [932, 6],
  [1020, 8],
  [1028, 10],
  [1558, 5.5],
  [1843, 6],
  [1925, 7],
  [2000, 10],
  [2230, 12],
);
const early = [seconds(505), seconds(535)];

export const timetable = {
  Opening: [
    departures(2355, [630, 40], [710, 25], [2300, 55]),
    departures(2242, [630, 25], [2155, 47]),
  ],
  Monday: [
    [...early, ...fromRV],
    [...early, ...fromBommasandra],
  ],
  Weekday: [fromRV, fromBommasandra],
  Saturday: [
    departures(
      2355,
      [600, 25],
      [625, 20],
      [705, 15],
      [720, 11],
      [731, 10],
      [2031, 12],
      [2207, 18],
      [2225, 20],
      [2305, 25],
    ),
    departures(2242, [600, 20], [640, 15], [655, 10], [1955, 12], [2231, 11]),
  ],
  Sunday: [
    departures(
      2355,
      [700, 18],
      [848, 14],
      [958, 12],
      [1046, 10],
      [2056, 12],
      [2220, 15],
      [2250, 20],
      [2330, 25],
    ),
    departures(
      2242,
      [700, 18],
      [812, 14],
      [908, 12],
      [1020, 10],
      [2020, 12],
      [2232, 10],
    ),
  ],
} as const;
