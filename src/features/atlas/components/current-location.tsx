import { MapPin } from "lucide-react";
import { coordinates } from "../data";
import { patch, useAtlasFields } from "../store";
import { compass, nearbyStreet, usePosition } from "./position";

export function CurrentLocation({ detailed = false }: { detailed?: boolean }) {
  const { x, y, heading, walk, immersion, altitude, data } = useAtlasFields(
    "x",
    "y",
    "heading",
    "walk",
    "immersion",
    "altitude",
    "data",
  );
  const { marker, offset, bearing, label, distant } = usePosition(x, y);
  const street =
    walk && !immersion ? nearbyStreet(data?.roads, x, y) : undefined;
  const [lat, lon] = coordinates(x, y);
  const details = offset + " " + marker.landmark;
  const coords = (
    <span className="font-mono text-[10px] whitespace-nowrap text-mist">
      {lat}° N · {lon}° E
    </span>
  );
  if (detailed)
    return (
      <section
        aria-label="Current location"
        className="flex items-start gap-2 rounded-lg bg-white/5 p-2 text-xs"
      >
        <MapPin size={16} className="mt-0.5 shrink-0 text-sun" aria-hidden />
        <div className="min-w-0">
          <strong>You are here</strong> · Facing {compass(heading)}
          <p>{details}</p>
          {street && <p>Near {street}</p>}
          <p className="text-mist">Nearest map reference · {marker.region}</p>
          {coords}
        </div>
      </section>
    );
  return (
    <button
      aria-label={
        "Current location: " +
        (street ? "Near " + street + ". " : "") +
        details +
        ". Open Places"
      }
      title={details + " · Open Places (M)"}
      onClick={() => patch({ panel: "Places" })}
      className="group grid w-44 gap-0.5 surface px-2.5 py-1.5 text-left text-[11px] hover:border-sun/60"
    >
      <span className="flex min-w-0 items-center gap-1 font-semibold">
        <MapPin aria-hidden size={13} className="shrink-0 text-sun" />
        <span className="truncate group-hover:text-sun">
          {street ?? (distant ? bearing + " of" : label)}
        </span>
        <span className="ml-auto text-[10px] text-sun">{compass(heading)}</span>
      </span>
      <span className="flex min-w-0 items-center gap-1 text-mist">
        {walk && <span className="shrink-0">{altitude.toFixed(1)} m ·</span>}
        <span className="truncate">
          {street
            ? label
            : distant
              ? marker.area
              : bearing + " · " + marker.region}
        </span>
      </span>
      {coords}
    </button>
  );
}
