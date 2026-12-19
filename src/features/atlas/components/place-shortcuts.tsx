import { Destination } from "./destination";
import { useContext, useMemo } from "react";
import { Shuffle, MapPin, Waves } from "lucide-react";
import { walkViews } from "../walk-views";
import type { Place } from "../data";
import { useAtlas, patch, enterLake, swimPlace } from "../store";

const tours = [
  { name: "27th Main · shopfronts", x: 1298.03, y: -561.51, bearing: 268 },
  { name: "Auto-rickshaw route", x: 176.36, y: -49, bearing: 354 },
  { name: "Service Road · crossing", x: -1105.43, y: -1012.39, bearing: 349 },
  { name: "Outer Ring Road · buses", x: -1041.8, y: 204.18, bearing: 249 },
  { name: "19th Main · cafés", x: 497.35, y: -688.37, bearing: 11 },
  { name: "Yellow Line · viaduct", x: -1509, y: -328, bearing: 249 },
  { name: "Residential · zebra", x: -1573.768, y: 169.226, bearing: 178.5 },
  { name: "Park · benches", x: 37.338, y: -443.43, bearing: 74, pitch: -14 },
  {
    name: "Neighbourhood · verge",
    x: -725.4,
    y: -408.99,
    bearing: 35,
    pitch: -15,
  },
  { name: "Park · birds", x: 44.4, y: -438.41, bearing: 182, pitch: -10 },
];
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
    if (view)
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
    } else if (tour?.pitch !== undefined)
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
