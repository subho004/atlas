import { useMemo } from "react";
import { useAtlas, patch } from "../store";

export function DistrictMap({ large = false }: { large?: boolean }) {
  const { x, y, heading, data, nav } = useAtlas();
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
      aria-label={large ? "Choose point on map" : "Open district map"}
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
        nav?.go(
          e.detail ? 4096 * ((e.clientX - b.left) / b.width - 0.5) : 0,
          e.detail ? 4096 * (0.5 - (e.clientY - b.top) / b.height) : 0,
        );
        patch({ panel: null });
      }}
    >
      <svg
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
      </svg>
    </button>
  );
}
