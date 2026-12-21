import { PlaceAccuracy } from "./place-accuracy";
import { StationAccess } from "./station-access";
import { inDistrict } from "../coverage";
import { MissionsInline } from "./missions-inline";
import { ArrowUpRight, MapPin, X } from "lucide-react";
import { coordinates } from "../data";
import { patch, useAtlas, switchMode } from "../store";
import { PlaceLabel } from "./place-label";

export function PlaceDetails() {
  const place = useAtlas((s) => s.selectedPlace);
  const riding = useAtlas((s) => s.ride?.riding);
  const walk = useAtlas((s) => s.walk);
  const switching = useAtlas((s) => s.switching);
  if (!place || riding) return null;
  const [lat, lon] = coordinates(place.x, place.y);
  const metadata = [
    ["Match", place.reason],
    ["Coordinates", lat + ", " + lon],
    ["Also known as", place.aliases.join(" · ")],
    ["Type", place.subcategory?.replaceAll("_", " ")],
    ["Status", place.status],
    ["Updated", place.updated],
    ["Confidence", place.confidence?.toFixed(2)],
    ["Place ID", place.id],
    ["Building", place.building],
  ];
  return (
    <section
      aria-label="Place details"
      data-walk={walk}
      className="pointer-events-auto absolute top-32 right-14 max-h-[45dvh] w-72 max-w-[calc(100%-3.5rem)] overflow-y-auto overscroll-contain surface p-3 wrap-anywhere max-sm:data-[walk=true]:top-46 sm:top-28 sm:left-0 [@media(max-height:480px)]:top-14 [@media(max-height:480px)]:left-1/2 [@media(max-height:480px)]:-translate-x-1/2"
      key={place.id}
    >
      <div className="flex items-start gap-2">
        <MapPin className="mt-0.5 text-sun" size={16} aria-hidden />
        <div className="min-w-0 grow" aria-live="polite">
          <h2 className="text-sm font-semibold">{place.name}</h2>
          <PlaceLabel place={place} />
        </div>
        <button
          className="-m-1 tool"
          onClick={() => patch({ selectedPlace: undefined })}
          aria-label="Dismiss place"
        >
          <X size={16} aria-hidden />
        </button>
      </div>
      {place.inScene && (
        <PlaceAccuracy
          key={place.id}
          x={place.x}
          y={place.y}
          building={place.building}
        />
      )}
      <MissionsInline />
      <StationAccess placeId={place.id} />
      {place.inScene && !inDistrict(place.x, place.y) && (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-1 text-mist">
          <span>Regional view · {walk ? "On foot" : "Fly"}</span>
          {!walk && (
            <button
              className="tool bg-white/5 px-2 text-sun"
              disabled={switching}
              onClick={() => void switchMode(true, place)}
            >
              Walk near mapped roads
            </button>
          )}
        </div>
      )}
      {!place.inScene && <p className="mt-2 text-sun">Outside 3D coverage</p>}
      <div className="mt-2 flex flex-wrap items-start justify-between gap-x-3 border-t border-white/15 pt-2">
        <details className="group min-w-0 open:order-last open:w-full">
          <summary className="cursor-pointer py-1 font-medium text-mist hover:text-sun focus-visible:outline-sun">
            Details &amp; sources
          </summary>
          <dl className="grid gap-1 py-1">
            {metadata.map(
              ([label, value]) =>
                value && (
                  <div key={label} className="grid grid-cols-3 gap-1">
                    <dt className="text-mist">{label}</dt>
                    <dd className="col-span-2">{value}</dd>
                  </div>
                ),
            )}
          </dl>
          <ul className="grid gap-1 border-t border-white/15 pt-2">
            {place.sources.map((source) => (
              <li key={source}>{source}</li>
            ))}
          </ul>
        </details>
        <a
          className="flex items-center gap-0.5 py-1 text-sun hover:underline"
          target="_blank"
          rel="noopener noreferrer"
          href={`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=18/${lat}/${lon}`}
        >
          OpenStreetMap
          <ArrowUpRight size={13} aria-hidden />
        </a>
      </div>
    </section>
  );
}
