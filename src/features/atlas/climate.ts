import { lastInstant } from "./clock";
export const seasons = {
  Winter: { weather: "Clear", wind: 3 },
  Summer: { weather: "Haze", wind: 5 },
  Monsoon: { weather: "Rain", wind: 9 },
  "Post-monsoon": { weather: "Cloudy", wind: 4 },
} as const;
export type Season = keyof typeof seasons;
export type Weather = (typeof seasons)[Season]["weather"];
export function ist(ms: number) {
  return new Date(ms + 19800000).toISOString().slice(0, 16);
}
export function climate(ms: number) {
  const month = Number(ist(ms).slice(5, 7));
  const season: Season =
    month === 12 || month < 3
      ? "Winter"
      : month < 6
        ? "Summer"
        : month < 10
          ? "Monsoon"
          : "Post-monsoon";
  return { season, ...seasons[season] };
}
export function changeTime(local: string) {
  const ms = Date.parse(local + "+05:30");
  return Number.isFinite(ms) &&
    ms >= Date.UTC(1900, 0, 1) - 19800000 &&
    ms <= lastInstant
    ? ms
    : undefined;
}
