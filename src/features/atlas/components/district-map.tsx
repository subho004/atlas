import { Destination } from "./destination";
import { RideLine } from "./ride-line";
import { missions } from "../missions/catalogue";
import { useMissions } from "../missions/engine";
import { useContext, useMemo, useState } from "react";
import { useAtlas, patch } from "../store";

type DistrictMapProps = {
  large?: boolean;
  onExplore?: (x: number, y: number) => void;
};
export function DistrictMap({ large = false, onExplore }: DistrictMapProps) {
  const { x, y, heading, data, nav, selectedPlace, ride } = useAtlas();
  const choose = useContext(Destination);
  const [district, setDistrict] = useState(false);
  const nearby = choose && !district;
  const span = nearby ? 600 : large ? 4096 : 1300;
  const scale = nearby ? 0.22 : large ? 1.6 : 1;
  const cx = large && !nearby ? 0 : x,
    cy = large && !nearby ? 0 : y;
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
    if (!data) return;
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
  }, [data]);
  return (
    <>
      {choose && (
        <div className="flex items-center justify-between text-xs">
          <span className="text-mist">
            {nearby ? "600 m across" : "HSR Layout · 4.1 km"}
          </span>
          <button
            className="tool bg-white/5 px-2 text-sun"
            onClick={() => setDistrict(!district)}
          >
            {nearby ? "Show whole district" : "Zoom to vehicle"}
          </button>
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
          const east =
            e.detail && b.width
              ? cx + span * ((e.clientX - b.left) / b.width - 0.5)
              : cx;
          const north =
            e.detail && b.height
              ? cy + span * (0.5 - (e.clientY - b.top) / b.height)
              : cy;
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
          {layers}
          <RideLine scale={nearby ? 0.155 : 1} />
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
