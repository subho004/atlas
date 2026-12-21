import { viewpoints } from "../construction";
import { Destination } from "./destination";
import { useContext, useMemo } from "react";
import { Shuffle, MapPin, Waves } from "lucide-react";
import { walkViews } from "../walk-views";
import type { Place } from "../data";
import { useAtlas, patch, enterLake, swimPlace } from "../store";
import { tours } from "../quick-tours";

const favorites = [
  "Agara Lake",
  "Agara Lake Trail",
  "HSR Layout BDA Complex",
  "Swabhiman Park",
  "27th Main Road",
  "17th Cross Road",
  "19th Main Road",
  "Sector 2 Park",
  "HSR Friends Park",
  "ITI Layout Lake",
  "National Public School HSR",
];
type PlaceShortcutsProps = { query: string };
export function PlaceShortcuts({ query }: PlaceShortcutsProps) {
  const data = useAtlas((s) => s.data);
  const featured = useMemo(
    () => [
      ...tours,
      ...(data?.places ?? []).filter((p) => favorites.includes(p.name)),
    ],
    [data],
  );
  const results = query
    ? tours.filter((p) => p.name.toLowerCase().includes(query.toLowerCase()))
    : featured;
  const choose = useContext(Destination);
  const swim = !choose && swimPlace.toLowerCase().includes(query.toLowerCase());
  function visit(p: Place) {
    if (choose) return choose(p);
    const { nav } = useAtlas.getState();
    const bearings: Record<string, number> = {
      "17th Cross Road": 88,
      "Agara Lake": 337,
      "Agara Lake Trail": 7,
      "ITI Layout Lake": 62,
    };
    const tour = tours.find((t) => t.name === p.name);
    const view =
      useAtlas.getState().walk && walkViews.find((v) => v.name === p.name);
    if (
      tour &&
      viewpoints.some((v) => v.name === tour.name) &&
      !useAtlas.getState().walk
    ) {
      nav?.scenic({
        x: tour.x + 19,
        y: tour.y - 23,
        altitude: 54,
        heading: 330,
        pitch: -35,
      });
    } else if (view)
      nav?.go(
        view.x,
        view.y,
        view.bearing,
        p.name === "Yellow Line · viaduct" ? 20 : 0,
      );
    else if (p.name === "Yellow Line · viaduct") {
      nav?.scenic({
        x: -1702,
        y: -394,
        heading: 75,
        pitch: -11,
        altitude: 52,
      });
    } else if (tour && "pitch" in tour && tour.pitch !== undefined)
      nav?.go(p.x, p.y, tour.bearing, tour.pitch);
    else nav?.go(p.x, p.y, tour?.bearing ?? bearings[p.name] ?? 0);
    patch({
      panel: null,
      selection: "",
      selectedPlace: undefined,
      lastPlace: p.name,
    });
  }
  function surprise() {
    const { x, y, lastPlace } = useAtlas.getState();
    const pool = featured.filter(
      (p) => p.name !== lastPlace && Math.hypot(x - p.x, y - p.y) > 400,
    );
    if (pool.length) visit(pool[Math.floor(Math.random() * pool.length)]);
  }
  if (!swim && !results.length) return null;
  return (
    <section aria-label="Quick tours" className="grid gap-1">
      {query || choose ? (
        <h3 className="text-xs font-semibold text-mist">
          {choose ? "Quick destinations" : "Quick tours"}
        </h3>
      ) : (
        <button
          className="tool bg-sun text-ink hover:bg-sun/90"
          onClick={surprise}
        >
          <Shuffle size={16} />
          Surprise me
        </button>
      )}
      {swim && (
        <button
          data-tour
          className="tool justify-start px-2 text-left"
          onClick={enterLake}
        >
          <Waves size={16} className="text-sun" />
          {swimPlace}
        </button>
      )}
      {results.map((p) => (
        <button
          data-tour
          className="tool justify-start px-2 text-left"
          key={p.name}
          onClick={() => visit(p)}
        >
          <MapPin size={16} className="text-sun" />
          {p.name}
        </button>
      ))}
    </section>
  );
}
