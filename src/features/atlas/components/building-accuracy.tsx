import { useEffect, useState } from "react";
import { accuracyKey, loadTotals } from "../accuracy";
import { intel, useIntel } from "../intelligence";
import { useAtlas } from "../store";
import { useAccuracy } from "./use-accuracy";

export function BuildingAccuracy() {
  const { accuracy, failed } = useAccuracy();
  const active = useIntel((s) => !!s.showAccuracy);
  const key = useAtlas((s) => accuracyKey(s.x, s.y));
  const [coverage, setCoverage] =
    useState<Awaited<ReturnType<typeof loadTotals>>>();
  const regional = key !== "hsr" && active;
  useEffect(() => {
    if (!regional || coverage) return;
    const controller = new AbortController();
    void loadTotals(
      AbortSignal.any([controller.signal, AbortSignal.timeout(12000)]),
    )
      .then(setCoverage)
      .catch(() => {
        /* The local legend still describes individual roofs. */
      });
    return () => controller.abort();
  }, [regional, coverage]);
  if (!accuracy)
    return (
      <p role="status">
        {failed
          ? "Building accuracy unavailable."
          : "Loading building sources…"}
      </p>
    );
  const stats = key === "hsr" ? accuracy.hsr : accuracy.cells[key];
  const heights = coverage?.[key]?.heights;
  const satellite = heights?.satellite ?? stats?.satellite;
  return (
    <div className="grid gap-1">
      <label className="flex items-center gap-1">
        <input
          type="checkbox"
          checked={active}
          className="size-4 accent-sun"
          onChange={(e) => intel({ showAccuracy: e.target.checked })}
        />
        Building accuracy
      </label>
      {active && (
        <>
          <div className="flex flex-wrap gap-x-2">
            <span className="text-roof-mid">OSM update</span>
            <span className="text-roof-low">Source height</span>
            <span className="text-heat-low">Satellite</span>
            <span className="text-heat-mid">Other estimate</span>
            <span className="text-roof-high">Unknown</span>
          </div>
          {stats && (
            <p>
              {key === "hsr" ? "HSR" : "Tile " + key} ·{" "}
              {stats.checked.toLocaleString("en-IN")} checked · {stats.updated}{" "}
              OSM heights updated · {stats.added} added
              {satellite !== undefined
                ? " · " +
                  satellite.toLocaleString("en-IN") +
                  (satellite === 1
                    ? " satellite estimate (2023)"
                    : " satellite estimates (2023)")
                : null}
            </p>
          )}
          {regional && heights && (
            <p>
              {heights.source} source heights · {heights.levels} from floors ·{" "}
              {heights.prior} inferred
            </p>
          )}
          <p className="text-mist">
            Overture {accuracy.sourceDate} · OSM {accuracy.osmDate}. Updates may
            include estimated heights. Click a roof for evidence.
          </p>
        </>
      )}
    </div>
  );
}
