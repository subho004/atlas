import { metroPlace, useMetro } from "./metro";
import { PlaceResult } from "./place-result";
import { useAtlas } from "../store";
type StationAccessProps = { placeId: string };
export function StationAccess({ placeId }: StationAccessProps) {
  const map = useMetro(true);
  const station = map?.stations.find((s) => s.placeId === placeId);
  const x = useAtlas((s) => (station ? s.x : 0)),
    y = useAtlas((s) => (station ? s.y : 0));
  // Entrance coordinates provide no sidewalk, crossing or drop-off topology.
  const warning = (
    <p className="mt-2 text-sun">
      No verified walking route or crossing to the entrance. Distances are
      straight-line estimates.
    </p>
  );
  if (!station) {
    if (
      !map?.stations.some((s) => s.entrances.some((d) => d.source === placeId))
    )
      return null;
    return (
      <div className="mt-2 border-t border-white/15 pt-2">
        {warning}
        <a
          className="inline-block py-1 underline"
          href={"https://www.openstreetmap.org/" + placeId}
          target="_blank"
          rel="noopener noreferrer"
        >
          OpenStreetMap · {placeId}
        </a>
      </div>
    );
  }
  return (
    <details key={placeId} className="mt-2 border-t border-white/15 pt-2">
      <summary className="cursor-pointer text-sun">
        {station.lines.join(" + ")} Line · {station.entrances.length || "No"}{" "}
        mapped entrances
      </summary>
      {station.entrances.length > 0 ? (
        warning
      ) : (
        <p className="mt-2 text-sun">
          Station point only. No gate location or walking route is mapped.
        </p>
      )}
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
