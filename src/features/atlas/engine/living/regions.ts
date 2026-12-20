import { cellSize, inDistrict, inCoverage } from "../../coverage";
import { prepareNetwork } from "./network";
import { simulation } from "./simulation";
import type { Point } from "./types";

type Streets = ReturnType<typeof simulation>;
export async function loadStreets(i: number, j: number, signal: AbortSignal) {
  const response = await fetch(`/atlas/region-life/${i}_${j}.bin`, { signal });
  if (!response.ok || !response.body) throw Error("Street network unavailable");
  const rows: unknown = await new Response(
    response.body.pipeThrough(new DecompressionStream("gzip")),
  ).json();
  const center = { x: (i + 0.5) * cellSize, y: (j + 0.5) * cellSize };
  return simulation(await prepareNetwork(rows, signal, center));
}

// Keep the district resident for returns and rides. A flyover should not
// start network work for every intermediate cell crossed by the camera.
export function streetRegions(signal: AbortSignal, load = loadStreets) {
  let controller: AbortController | undefined, streets: Streets | undefined;
  let a = 0,
    b = 0,
    dwell = 0,
    failed = false;
  function current({ x, y }: Point, elapsed: number, home?: Streets) {
    const core = inDistrict(x, y);
    const i = core ? 0 : Math.floor(x / cellSize),
      j = core ? 0 : Math.floor(y / cellSize);
    if (i !== a || j !== b) {
      controller?.abort();
      controller = streets = undefined;
      failed = false;
      dwell = 0;
      a = i;
      b = j;
    }
    if (core) return home;
    if (!inCoverage(x, y) || signal.aborted) return;
    dwell += Math.min(0.1, elapsed);
    if (!controller && dwell >= 0.15) {
      controller = new AbortController();
      const active = AbortSignal.any([signal, controller.signal]);
      void load(i, j, active)
        .then((result) => {
          if (!active.aborted) streets = result;
        })
        .catch((error: unknown) => {
          if (active.aborted) return;
          console.warn("Regional street activity unavailable", error);
          failed = true;
          controller = undefined;
          dwell = -20;
        });
    }
    return streets;
  }
  return { current, failed: () => failed };
}
