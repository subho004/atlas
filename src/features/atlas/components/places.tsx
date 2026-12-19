import { useState } from "react";
import { Shuffle, MapPin, Waves } from "lucide-react";
import { walkViews } from "../walk-views";
import type { Place } from "../data";
import { useAtlas, patch, enterLake, swimPlace } from "../store";
import { DistrictMap } from "./district-map";

const tours = [
  { name: "Service Road · crossing", x: -1105.43, y: -1012.39, bearing: 349 },
  { name: "Outer Ring Road · buses", x: -1041.8, y: 204.18, bearing: 249 },
  { name: "19th Main · cafés", x: 497.35, y: -688.37, bearing: 11 },
  { name: "Yellow Line · viaduct", x: -1509, y: -328, bearing: 249 },
];
const favorites = [
  ...tours.map((p) => p.name),
  "27th Main · shopfronts",
  "Auto-rickshaw route",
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
export function Places() {
  const [query, search] = useState("");
  const { data, nav, x, y, lastPlace } = useAtlas();
  const places = [
    { name: "27th Main · shopfronts", x: 1298.03, y: -561.51 },
    { name: "Auto-rickshaw route", x: 176.36, y: -49 },
    ...tours,
    ...(data?.places ?? []),
  ];
  const featured = places.filter((p) => favorites.includes(p.name));
  const results = query
    ? places
        .filter((p) => p.name.toLowerCase().includes(query.toLowerCase()))
        .slice(0, 15)
    : featured;
  const swim = swimPlace.toLowerCase().includes(query.toLowerCase());
  function visit(p: Place) {
    const bearings: Record<string, number> = {
      "27th Main · shopfronts": 268,
      "Auto-rickshaw route": 354,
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
    } else nav?.go(p.x, p.y, tour?.bearing ?? bearings[p.name] ?? 0);
    if (p.name === "Yellow Line · viaduct")
      patch((s) => ({ replay: s.replay + 1 }));
    patch({ panel: null, selection: "", lastPlace: p.name });
  }
  function surprise() {
    const pool = featured.filter(
      (p) => p.name !== lastPlace && Math.hypot(x - p.x, y - p.y) > 400,
    );
    if (pool.length) visit(pool[Math.floor(Math.random() * pool.length)]);
  }
  return (
    <div className="grid gap-3">
      <input
        className="field"
        type="search"
        aria-label="Search HSR Layout"
        placeholder="Search streets and places"
        value={query}
        onChange={(e) => search(e.target.value)}
      />
      {!query && (
        <>
          <DistrictMap large />
          <button
            className="tool bg-sun text-ink hover:bg-sun/90"
            onClick={surprise}
          >
            <Shuffle size={16} />
            Surprise me
          </button>
        </>
      )}
      {swim && (
        <button
          className="tool justify-start px-2 text-left"
          onClick={enterLake}
        >
          <Waves size={16} className="text-sun" />
          {swimPlace}
        </button>
      )}
      {results.map((p) => (
        <button
          className="tool justify-start px-2 text-left"
          key={p.name}
          onClick={() => visit(p)}
        >
          <MapPin size={16} className="text-sun" />
          {p.name}
        </button>
      ))}
      {!swim && !results.length && <p role="status">No matching places</p>}
    </div>
  );
}
