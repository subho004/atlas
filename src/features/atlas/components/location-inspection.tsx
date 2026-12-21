import { X } from "lucide-react";
import { coordinates } from "../data";
import {
  intel,
  useIntel,
  band,
  cell,
  layers,
  describe,
  reading,
} from "../intelligence";
export function Inspection() {
  const { probe, grid, layer, heights, minimum } = useIntel();
  if (!probe || !grid)
    return (
      <p className="text-mist">
        Click a surface in Fly to inspect its cell. Enable 3D heights for
        building details.
      </p>
    );
  const { x, y, height, flag, id } = probe;
  const value = reading(grid, cell(x, y), layer);
  return (
    <section
      className="grid gap-1 rounded-lg bg-white/5 p-2"
      aria-label="Location inspection"
    >
      <div className="flex items-center justify-between">
        <span>{coordinates(x, y).join("° · ")}°</span>
        <button
          className="tool"
          aria-label="Clear inspection"
          onClick={() => intel({ probe: undefined })}
        >
          <X size={14} />
        </button>
      </div>
      <strong>
        {layers[layer][0]} · {describe(layer, value)}
      </strong>
      {value !== undefined && value > 0 && band(layer, value) < minimum && (
        <span className="text-mist">Hidden by band filter</span>
      )}
      {heights && (
        <span>
          {height
            ? height +
              " m · " +
              (flag === "source"
                ? "Source height"
                : flag === "levels"
                  ? "Estimate from floors"
                  : flag
                    ? "Estimated height"
                    : "Regional model · per-building source unknown")
            : (probe.coverage ?? "No local footprint at this point")}
        </span>
      )}
      {heights && id && <span className="text-mist">{id}</span>}
    </section>
  );
}
