import { metroPlace, useMetro } from "./metro";
import { PlaceResult } from "./place-result";
import { useAtlas } from "../store";
type StationAccessProps = { placeId: string };
export function StationAccess({ placeId }: StationAccessProps) {
  const map = useMetro(true);
  const station = map?.stations.find((s) => s.placeId === placeId);
  const x = useAtlas((s) => s.x),
    y = useAtlas((s) => s.y);
  if (!station) return null;
  return (
    <details className="mt-2 border-t border-white/15 pt-2">
      <summary className="cursor-pointer text-sun">
        {station.lines.join(" + ")} Line · {station.entrances.length || "No"}{" "}
        mapped entrances
      </summary>
      {station.entrances.map((door) => (
        <PlaceResult
          key={door.source}
          place={metroPlace(station, { x, y }, door)}
          nameOnly={false}
        />
      ))}
      <small>© OpenStreetMap contributors · Vonter/bmrcl-gtfs</small>
    </details>
  );
}
