import { asset } from "@/lib/assets";
import { routeFrame } from "./ride-map";
import { YellowTrains } from "./yellow-trains";
import { lines, metroPlace, useMetro } from "./metro";
import { PlaceResult } from "./place-result";
import { cityBounds, clampEast, clampNorth, inDistrict } from "../coverage";
import { Destination } from "./destination";
import { RideLine } from "./ride-line";
import { missions } from "../missions/catalogue";
import { useMissions } from "../missions/engine";
import { useContext, useMemo, useState } from "react";
import { useAtlasFields, patch } from "../store";

type DistrictMapProps = {
  large?: boolean;
  onExplore?: (x: number, y: number) => void;
};
export function DistrictMap({ large = false, onExplore }: DistrictMapProps) {
  const { x, y, heading, data, nav, selectedPlace, ride } = useAtlasFields(
    "x",
    "y",
    "heading",
    "data",
    "nav",
    "selectedPlace",
    "ride",
  );
  const choose = useContext(Destination);
  const [view, setView] = useState<"local" | "district" | "city" | "route">(
    "local",
  );
  const auto = !!choose && ride?.vehicle === "auto";
  const { x: goalX, y: goalY, line } = ride?.destination ?? {};
  const fit = useMemo(
    () =>
      view === "route" && line && goalX !== undefined && goalY !== undefined
        ? routeFrame(goalX, goalY, line)
        : undefined,
    [view, line, goalX, goalY],
  );
  const away = !inDistrict(x, y);
  const [overview, setOverview] = useState(away);
  const nearby = !!choose && (view === "local" || (view === "route" && !fit));
  const regional = choose
    ? (fit?.regional ?? (view === "city" || (nearby && away)))
    : large
      ? overview
      : away;
  const metro = useMetro(large && regional && !nearby && !fit);
  const [code, setCode] = useState("");
  const selected = metro?.stations.find((s) => s.code === code);
  const tracks = useMemo(
    () =>
      metro?.routes.map((r) => (
        <polyline
          key={r.source}
          fill="none"
          stroke={lines[r.line]}
          strokeWidth={300}
          points={r.points.map(([a, b]) => a + "," + -b).join(" ")}
        />
      )),
    [metro],
  );
  const { west, east, south, north } = cityBounds;
  const span =
    fit?.span ??
    (nearby
      ? 600
      : regional
        ? large
          ? Math.max(east - west, north - south)
          : 3200
        : large
          ? 4096
          : 1300);
  const scale = large ? Math.min(13, span / 2560) : regional ? 2 : 1;
  const cx =
      fit?.x ?? (large && !nearby ? (regional ? (west + east) / 2 : 0) : x),
    cy =
      fit?.y ?? (large && !nearby ? (regional ? (north + south) / 2 : 0) : y);
  const stops =
    nearby && !onExplore
      ? ride?.options?.filter(
          (p) => Math.max(Math.abs(p.x - x), Math.abs(p.y - y)) <= 285,
        )
      : undefined;
  const target = useMissions(
    (state) =>
      missions.find((m) => m.id === state.active)?.steps[state.step]?.target,
  );
  const layers = useMemo(() => {
    if (!data || regional) return;
    const path = (line: number[][]) =>
      "M" +
      line.map(([a, b]) => Math.round(a) + " " + Math.round(-b)).join("L");
    return (
      <>
        <path className="fill-park" d={data.parks.map(path).join("")} />
        <path className="fill-lake" d={data.water.map(path).join("")} />
        <path
          className="stroke-road"
          fill="none"
          strokeWidth={9}
          d={data.roads.map((r) => path(r.line)).join("")}
        />
        <path
          className="stroke-mist"
          fill="none"
          strokeWidth={15}
          d={data.roads
            .filter((r) => r.width >= 9)
            .map((r) => path(r.line))
            .join("")}
        />
      </>
    );
  }, [data, regional]);

  return (
    <>
      {large && !choose && (
        <div className="flex items-center justify-between text-xs text-mist">
          <span>{regional ? "Bengaluru · 74 km" : "HSR Layout · 4.1 km"}</span>
          <button
            className="tool px-2 text-sun"
            onClick={() => setOverview(!overview)}
          >
            {regional ? "Show HSR Layout" : "Show Bengaluru"}
          </button>
        </div>
      )}
      {choose && (
        <div className="flex flex-wrap items-center gap-1 text-xs">
          <span className="mr-auto text-mist">
            {nearby
              ? "600 m across"
              : fit
                ? "Whole route"
                : regional
                  ? "Bengaluru · 74 km"
                  : "HSR Layout · 4.1 km"}
          </span>
          {(!nearby || !away) && (
            <button
              className="tool bg-white/5 px-2 text-sun"
              onClick={() => setView(nearby ? "district" : "local")}
            >
              {nearby ? "Show whole district" : "Zoom to vehicle"}
            </button>
          )}
          {auto && view !== "city" && (
            <button
              className="tool bg-white/5 px-2 text-sun"
              onClick={() => setView("city")}
            >
              Show Bengaluru
            </button>
          )}
          {line && !fit && (
            <button
              className="tool bg-white/5 px-2 text-sun"
              onClick={() => setView("route")}
            >
              Fit route
            </button>
          )}
        </div>
      )}
      <button
        aria-label={
          onExplore
            ? "Find places near this point"
            : large
              ? choose
                ? "Set destination on map"
                : "Choose point on map"
              : "Open district map"
        }
        className={
          large
            ? "block aspect-square w-full overflow-hidden rounded-xl bg-ink"
            : "block size-24 overflow-hidden surface rounded-full border-2 border-white/40"
        }
        onClick={(e) => {
          if (!large) {
            patch({ panel: "Places" });
            return;
          }
          const b = e.currentTarget.getBoundingClientRect();
          const rawEast =
            e.detail && b.width
              ? cx + span * ((e.clientX - b.left) / b.width - 0.5)
              : cx;
          const rawNorth =
            e.detail && b.height
              ? cy + span * (0.5 - (e.clientY - b.top) / b.height)
              : cy;
          const east = clampEast(rawEast),
            north = clampNorth(rawNorth);
          if (onExplore) return onExplore(east, north);
          if (choose) {
            const stop =
              e.detail &&
              stops?.find((p) => Math.hypot(p.x - east, p.y - north) <= 18);
            return choose(stop || { x: east, y: north, name: "Map pin" });
          }
          try {
            nav?.go(east, north);
            patch({ panel: null, selectedPlace: undefined, selection: "" });
          } catch {
            patch({
              panel: null,
              selection: "No safe landing here. Try a nearby street.",
            });
          }
        }}
      >
        <svg
          aria-hidden="true"
          className="size-full"
          viewBox={`${cx - span / 2} ${-cy - span / 2} ${span} ${span}`}
        >
          {regional && (
            <>
              <image
                href={asset("/atlas/regional-map.webp")}
                x={west}
                y={-north}
                width={east - west}
                height={north - south}
                preserveAspectRatio="none"
              />
              {tracks}
              {metro && <YellowTrains map={metro} />}
              {metro?.stations.map((s) => (
                <circle
                  key={s.code}
                  cx={s.x}
                  cy={-s.y}
                  r={s.code === code ? 690 : s.lines.length > 1 ? 345 : 265}
                  fill={s.code === code ? "white" : lines[s.lines[0]]}
                  stroke="black"
                  strokeWidth={78}
                />
              ))}
              <rect
                x={-2048}
                y={-2048}
                width={4096}
                height={4096}
                className="fill-none stroke-sun"
                strokeWidth={span / 600}
              />
            </>
          )}
          {layers}
          <RideLine scale={span / 4096} />
          {stops?.map((p) => (
            <circle
              key={p.name}
              cx={p.x}
              cy={-p.y}
              r={12}
              className="fill-sun stroke-ink"
              strokeWidth={4}
            />
          ))}
          <g
            transform={`translate(${x} ${-y}) rotate(${heading}) scale(${scale})`}
          >
            <path
              d="M0 -115L85 88 0 51 -85 88Z"
              className="fill-sun stroke-ink"
              strokeWidth={15}
            />
          </g>
          {target && (
            <g
              transform={`translate(${target.x} ${-target.y}) scale(${scale})`}
            >
              <path
                d="M0 0V-198H136L100 -140L136 -82H0"
                strokeWidth={16}
                className="fill-sun stroke-ink"
              />
            </g>
          )}
          {selectedPlace?.inScene && (
            <g
              transform={`translate(${selectedPlace.x} ${-selectedPlace.y}) scale(${scale})`}
            >
              <circle
                r="82"
                className="fill-ink/80 stroke-snow"
                strokeWidth={16}
              />
              <circle r="45" className="fill-sun" />
            </g>
          )}
        </svg>
      </button>
      {metro && !onExplore && (
        <div className="grid gap-1 text-xs">
          <span className="text-mist">
            White dots · simulated Yellow Line trains
          </span>
          <select
            aria-label="Metro station"
            className="field w-full"
            value={code}
            onChange={(e) => setCode(e.target.value)}
          >
            <option value="">Explore metro stations</option>
            {Object.keys(lines).map((line) => (
              <optgroup key={line} label={line + " Line"}>
                {metro.stations
                  .filter((s) => s.lines.some((l) => l === line))
                  .map((s) => (
                    <option key={s.code} value={s.code}>
                      {s.name}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
          {selected && (
            <PlaceResult
              key={code}
              place={metroPlace(selected, { x, y })}
              nameOnly={false}
            />
          )}
          <small className="text-mist">
            © OpenStreetMap contributors · Vonter/bmrcl-gtfs
          </small>
        </div>
      )}
      {choose && !!stops?.length && (
        <div className="flex flex-wrap items-center gap-1 text-xs">
          <span className="mr-auto text-sun">● Reachable stops</span>
          {stops
            .filter((p) => p.name !== ride?.suggested?.name)
            .map((p) => (
              <button
                key={p.name}
                className="tool bg-white/5 px-1.5"
                onClick={() => choose(p)}
              >
                {p.name}
              </button>
            ))}
        </div>
      )}
    </>
  );
}
