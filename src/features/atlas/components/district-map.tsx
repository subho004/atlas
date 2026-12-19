import { missions } from "../missions/catalogue";
import { useMissions } from "../missions/engine";
import { useMemo } from "react";
import { useAtlas, patch } from "../store";

type DistrictMapProps = {
  large?: boolean;
  onExplore?: (x: number, y: number) => void;
};
export function DistrictMap({ large = false, onExplore }: DistrictMapProps) {
  const { x, y, heading, data, nav, selectedPlace } = useAtlas();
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
    <button
      aria-label={
        onExplore
          ? "Find places near this point"
          : large
            ? "Choose point on map"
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
            ? 4096 * ((e.clientX - b.left) / b.width - 0.5)
            : 0;
        const north =
          e.detail && b.height
            ? 4096 * (0.5 - (e.clientY - b.top) / b.height)
            : 0;
        if (onExplore) return onExplore(east, north);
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
        viewBox={
          large ? "-2048 -2048 4096 4096" : `${x - 650} ${-y - 650} 1300 1300`
        }
      >
        {layers}
        <g
          transform={`translate(${x} ${-y}) rotate(${heading}) scale(${large ? 1.6 : 1})`}
        >
          <path
            d="M0 -115L85 88 0 51 -85 88Z"
            className="fill-sun stroke-ink"
            strokeWidth={15}
          />
        </g>
        {target && (
          <g
            transform={`translate(${target.x} ${-target.y}) scale(${large ? 1.6 : 1})`}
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
            transform={`translate(${selectedPlace.x} ${-selectedPlace.y}) scale(${large ? 1.6 : 1})`}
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
  );
}
