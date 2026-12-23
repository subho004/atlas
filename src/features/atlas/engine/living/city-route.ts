import { asset } from "@/lib/assets";
import { cellKey, cellSize, inCoverage, inDistrict } from "../../coverage";
import { fleetStyle } from "./fleet-style";
import {
  clearOfPaint,
  passingRoom,
  stopRadius,
  type StopCheck,
} from "./stop-clearance";
import {
  locate,
  parseRoads,
  search,
  type Roads,
  type Pin,
  type Projection,
  type LanePoint,
} from "./city-route-graph";

let cache: Roads | undefined;
const radius = stopRadius(fleetStyle("auto", 0));

async function load(signal: AbortSignal) {
  signal.throwIfAborted();
  if (cache) return cache;
  const response = await fetch(asset("/atlas/auto-roads.bin"), { signal });
  if (!response.ok || !response.body) throw Error("Auto roads unavailable");
  const data = await new Response(
    response.body.pipeThrough(new DecompressionStream("gzip")),
  ).arrayBuffer();
  signal.throwIfAborted();
  return (cache ??= parseRoads(data));
}

export async function cityPickup(
  start: Pin,
  signal: AbortSignal,
  free?: (x: number, y: number, heading: number) => boolean,
) {
  const stop = locate(
    await load(signal),
    start,
    undefined,
    (x, y, heading) =>
      clearOfPaint(x, y, radius) && (!free || free(x, y, heading)),
  );
  if (stop)
    return { x: stop.x, y: stop.y, heading: stop.heading, width: stop.width };
}

function area(x: number, y: number) {
  return inDistrict(x, y) ? "home" : cellKey(x, y);
}

// A join between offset lanes can approach a junction from a very
// different angle than the road used to project the pin. Verify the door
// on the final driven segment and, if needed, stop earlier on that route.
function arrivingStop(
  path: LanePoint[],
  pin: Pin,
  maxGap: number,
  available: (x: number, y: number, heading: number) => boolean,
) {
  let remaining = 32;
  for (let i = path.length - 1; i > 0 && remaining >= 0; i--) {
    const end = path[i],
      prev = path[i - 1];
    const dx = end.x - prev.x,
      dy = end.y - prev.y;
    const length = Math.hypot(dx, dy);
    const heading = (Math.atan2(dx, dy) * 180) / Math.PI;
    for (let d = 0; d <= remaining && length - d >= 0.03; d += 0.5) {
      const x = end.x - (dx * d) / length,
        y = end.y - (dy * d) / length;
      if (
        Math.hypot(x - pin.x, y - pin.y) > maxGap ||
        !available(x, y, heading)
      )
        continue;
      path.length = i + 1;
      if (d > 0) path[i] = { x, y, width: end.width };
      return path;
    }
    remaining -= length;
  }
}

export async function cityRoute(
  start: Pin,
  end: Pin,
  signal: AbortSignal,
  prepareExit?: (point: Pin) => Promise<StopCheck>,
): Promise<LanePoint[] | undefined> {
  const nearby: Projection[] = [];
  const roads = await load(signal),
    a = locate(roads, start),
    closest = locate(roads, end, nearby);
  if (!a || !closest) return;
  const exits = new Map<string, StopCheck>();
  if (prepareExit)
    exits.set(area(closest.x, closest.y), await prepareExit(closest));
  signal.throwIfAborted();
  function available(x: number, y: number, heading: number) {
    return (
      clearOfPaint(x, y, radius + passingRoom) &&
      (!prepareExit ||
        !!exits.get(area(x, y))?.(x, y, (-heading * Math.PI) / 180))
    );
  }
  const maxGap = Math.hypot(closest.x - end.x, closest.y - end.y) + 32;
  const route = async (stop: Projection) => {
    const path = await search(
      roads,
      a,
      stop,
      signal,
      nearby.filter((q) => available(q.x, q.y, q.heading)),
      end,
    );
    return path && prepareExit
      ? arrivingStop(path, end, maxGap, available)
      : path;
  };
  if (available(closest.x, closest.y, closest.heading)) {
    const path = await route(closest);
    if (path) return path;
  }

  // Only rescan if the nearest stop needs moving. Bound the extra walk
  // relative to the closest connected lane even for remote destinations.
  nearby.length = 0;
  if (prepareExit) {
    // When a pin straddles a seam the closest lane may be blocked on
    // one side only. Probe at most four cells around the requested pin.
    const span = Math.min(cellSize / 2 - 1, maxGap);
    for (const x of [end.x - span, end.x + span]) {
      for (const y of [end.y - span, end.y + span]) {
        const key = area(x, y);
        if (!inCoverage(x, y) || exits.has(key)) continue;
        signal.throwIfAborted();
        exits.set(key, await prepareExit({ x, y }));
      }
    }
    signal.throwIfAborted();
  }
  const b = locate(roads, end, nearby, available, maxGap);
  if (b) return route(b);
}
