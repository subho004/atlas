import { useMemo } from "react";
import { useAtlas } from "../store";

export function RideLine({ scale }: { scale: number }) {
  const destination = useAtlas((s) => s.ride?.destination);
  const line = destination?.line;
  const points = useMemo(
    () => line?.map(([a, b]) => a + "," + -b).join(" "),
    [line],
  );
  if (!destination || !line) return null;
  const { x, y } = destination;
  const end = line.at(-1);
  if (!end) return null;
  return (
    <g strokeLinejoin="round" strokeLinecap="round" fill="none">
      <polyline
        points={points}
        className="stroke-ink"
        strokeWidth={scale * 64}
      />
      <polyline
        points={points}
        className="stroke-sun"
        strokeWidth={scale * 35}
      />
      <line
        x1={end[0]}
        y1={-end[1]}
        x2={x}
        y2={-y}
        className="stroke-snow"
        strokeWidth={scale * 18}
        strokeDasharray={`${scale * 15} ${scale * 30}`}
      />
      <circle
        cx={end[0]}
        cy={-end[1]}
        r={scale * 40}
        className="fill-ink stroke-sun"
        strokeWidth={scale * 20}
      />
      <path
        transform={`translate(${x} ${-y}) scale(${scale})`}
        d="M0 0V-175H126L90 -122L126 -70H0"
        className="fill-snow stroke-ink"
        strokeWidth={14}
      />
    </g>
  );
}
