import { useEffect, useState } from "react";
import { Layers, ChevronDown, X } from "lucide-react";
import { Inspection } from "./location-inspection";
import { Legend } from "./intelligence-legend";
import { patch, useAtlas } from "../store";
import { intel, layers, loadGrid, bandCount, useIntel } from "../intelligence";
import { Neighbourhoods } from "./neighbourhoods";

export function Intelligence() {
  const {
    active,
    grid,
    layer,
    heights,
    traffic,
    opacity,
    minimum,
    error,
    retry,
  } = useIntel();
  const [fold, setFold] = useState(false);
  const panel = useAtlas((s) => s.panel);
  useEffect(() => {
    if (!active || grid) return;
    const controller = new AbortController();
    void loadGrid(
      AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]),
    )
      .then((result) => {
        if (!controller.signal.aborted)
          intel({ grid: result, error: undefined });
      })
      .catch(() => {
        if (!controller.signal.aborted)
          intel({ error: "Could not load the city data." });
      });
    return () => controller.abort();
  }, [active, grid, retry]);
  if (panel) return null;
  return (
    <aside
      aria-label="City intelligence"
      className="absolute top-20 right-3 z-10 max-h-[65dvh] max-w-[calc(100vw-1.5rem)] overflow-y-auto overscroll-contain surface p-1 text-xs max-sm:top-32 max-sm:max-h-[53dvh]"
    >
      {!active ? (
        <button
          className="tool gap-1.5 px-2"
          aria-label="City Intelligence"
          title="City Intelligence"
          onClick={() => {
            patch({ selectedPlace: undefined, selection: "" });
            setFold(false);
            intel({ active: true, error: undefined });
          }}
        >
          <Layers size={16} className="text-sun" />
          <span className="max-sm:sr-only">City Intelligence</span>
        </button>
      ) : (
        <>
          <div className="sticky -top-1 z-10 flex justify-between gap-2 rounded-lg bg-ink">
            <button
              className="tool gap-1 px-2 font-semibold"
              aria-expanded={!fold}
              onClick={() => setFold(!fold)}
            >
              <ChevronDown size={14} />
              City Intelligence
            </button>
            <button
              className="tool gap-1 px-2 text-sun"
              onClick={() =>
                intel({
                  active: false,
                  probe: undefined,
                  grid: undefined,
                  vehicles: undefined,
                  heightError: false,
                })
              }
            >
              Explore <X size={14} />
            </button>
          </div>
          {!fold && (
            <div className="grid w-72 max-w-full gap-3 p-2 wrap-anywhere">
              {error ? (
                <div role="alert">
                  {error}{" "}
                  <button
                    className="tool"
                    onClick={() =>
                      intel({ retry: retry + 1, error: undefined })
                    }
                  >
                    Retry
                  </button>
                </div>
              ) : !grid ? (
                <p role="status">Loading city data…</p>
              ) : (
                <>
                  <select
                    className="field"
                    aria-label="Map layer"
                    value={layer}
                    onChange={(e) =>
                      intel({ layer: Number(e.target.value), minimum: 1 })
                    }
                  >
                    {layers.map(([name], i) => (
                      <option key={name} value={i}>
                        {name}
                      </option>
                    ))}
                  </select>
                  <Legend />
                  <div className="flex justify-between gap-1">
                    {(["heights", "traffic"] as const).map((k) => (
                      <label key={k} className="flex items-center gap-1">
                        <input
                          type="checkbox"
                          className="size-4 accent-sun"
                          checked={k === "heights" ? heights : traffic}
                          onChange={(e) =>
                            intel(
                              k === "heights"
                                ? {
                                    heights: e.target.checked,
                                    probe: undefined,
                                    heightError: false,
                                  }
                                : {
                                    traffic: e.target.checked,
                                    vehicles: undefined,
                                  },
                            )
                          }
                        />
                        {k === "heights" ? "3D heights" : "Simulated traffic"}
                      </label>
                    ))}
                  </div>
                  <label className="flex items-center justify-between gap-2">
                    Opacity {opacity}%
                    <input
                      className="w-36 accent-sun"
                      type="range"
                      min="0"
                      max="100"
                      value={opacity}
                      onChange={(e) =>
                        intel({ opacity: e.target.valueAsNumber })
                      }
                    />
                  </label>
                  {bandCount(layer) > 1 && (
                    <select
                      className="field"
                      aria-label="Minimum colour band"
                      value={minimum}
                      onChange={(e) =>
                        intel({ minimum: Number(e.target.value) })
                      }
                    >
                      <option value="1">All bands</option>
                      <option value="2">
                        {bandCount(layer) === 2 ? "Two stops" : "Medium & high"}
                      </option>
                      {bandCount(layer) === 3 && (
                        <option value="3">High only</option>
                      )}
                    </select>
                  )}
                  <Inspection />
                  <Neighbourhoods grid={grid} layer={layer} />
                </>
              )}
            </div>
          )}
        </>
      )}
    </aside>
  );
}
