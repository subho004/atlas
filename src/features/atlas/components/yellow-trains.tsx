import { useMemo } from "react";
import { yellowTrack } from "../engine/living/rail-map";
import { useAtlas } from "../store";
import type { MapData } from "./metro";
type YellowTrainsProps = { map: MapData };
export function YellowTrains({ map }: YellowTrainsProps) {
  const now = useAtlas((s) => s.now);
  const profile = useAtlas((s) => s.preferences.profile);
  const tracks = useMemo(() => {
    const stations = map.stations.filter((s) => s.lines.includes("Yellow"));
    if (stations.length !== 16) return [];
    return map.routes
      .filter((r) => r.line === "Yellow")
      .map((r) => yellowTrack(r.points, stations));
  }, [map]);
  return (
    <g data-trains="Yellow">
      {tracks.map((track) =>
        track
          .positions(now, profile)
          .map((train) => (
            <circle
              key={track.direction + "-" + train.departure}
              cx={train.x}
              cy={-train.y}
              r={285}
              fill="white"
              stroke="#904400"
              strokeWidth={115}
            />
          )),
      )}
    </g>
  );
}
