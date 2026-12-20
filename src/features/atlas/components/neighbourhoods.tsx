import { regions } from "./geography";
import {
  compare,
  isMean,
  describe,
  intel,
  useIntel,
  type Grid,
} from "../intelligence";
import { patch, useAtlas } from "../store";

const anchors = regions.flatMap((r) => r.areas);
export function Neighbourhoods({ grid, layer }: { grid: Grid; layer: number }) {
  const pair = useIntel((s) => s.pair);
  const walk = useAtlas((s) => s.walk);
  return (
    <section
      aria-label="Compare neighbourhoods"
      className="grid gap-2 border-t border-white/15 pt-2"
    >
      <strong>Compare neighbourhoods</strong>
      <span className="text-mist">
        1.024 km squares around landmarks ·{" "}
        {layer === 1 ? "highest class" : isMean(layer) ? "mean" : "total"}{" "}
        across all bands
      </span>
      {pair.map((name, index) => {
        const anchor = anchors.find((a) => a[0] === name);
        if (!anchor) return null;
        const [, , x, y, landmark] = anchor;
        return (
          <div
            key={index}
            className="grid grid-cols-[1fr_auto] items-center gap-1"
          >
            <select
              value={name}
              aria-label={"Neighbourhood " + (index + 1)}
              className="field min-w-0"
              onChange={(e) =>
                intel({
                  pair: pair.map((v, i) => (i === index ? e.target.value : v)),
                })
              }
            >
              {regions.map((r) => (
                <optgroup key={r.id} label={r.name}>
                  {r.areas.map(([label]) => (
                    <option key={label}>{label}</option>
                  ))}
                </optgroup>
              ))}
            </select>
            <button
              className="tool px-2 text-sun"
              disabled={walk}
              aria-label={"View " + name}
              onClick={() => {
                patch({ selectedPlace: undefined, selection: "" });
                intel({ probe: undefined });
                useAtlas.getState().nav?.scenic({
                  x,
                  y: y - 135,
                  altitude: 480,
                  heading: 0,
                  pitch: -74,
                });
              }}
            >
              View
            </button>
            <span className="col-span-2">
              {describe(layer, compare(grid, x, y, layer))}{" "}
              <span className="text-mist">· {landmark}</span>
            </span>
          </div>
        );
      })}
      {walk && <span>Switch to Fly to move between areas.</span>}
    </section>
  );
}
