import { authorised, type Approved } from "./catalogue";
import type { Market } from "./fm-guide";

export function liveStation(
  stations: Approved[],
  market: Market,
  khz: number,
  now: number,
) {
  const label = market.stations[khz];
  if (!label) return;
  return stations.find(
    (s) =>
      s.provider === "station" &&
      s.kind === "live" &&
      s.technical === "tested" &&
      s.fm?.city === market.city &&
      s.fm.khz === khz &&
      s.station === label &&
      authorised(s, now),
  );
}

// All three Atlas scores are 96 seconds. Offset adjacent presets by a full
// score and stagger repeated sets so returning to a preset rejoins its clock.
const scores = ["canopy", "afterglow", "terrace"];
export function programme(
  stations: Approved[],
  market: Market,
  khz: number,
  now: number,
) {
  const live = liveStation(stations, market, khz, now);
  if (live) return { item: live, offset: 0 };
  const index = Object.keys(market.stations).indexOf(String(khz));
  const slot = index < 0 ? khz / 100 : index;
  const seconds = now / 1000 + slot * 96 + Math.floor(slot / 3) * 17;
  const playlist = scores.flatMap((id) =>
    stations.filter(
      (s) => s.id === id && s.provider === "original" && authorised(s, now),
    ),
  );
  if (!playlist.length) return;
  return {
    item: playlist[Math.floor(seconds / 96) % playlist.length],
    offset: seconds % 96,
  };
}
