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

async function load(signal: AbortSignal) {
  signal.throwIfAborted();
  if (cache) return cache;
  const response = await fetch("/atlas/auto-roads.bin", { signal });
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
  const stop = locate(await load(signal), start, undefined, free);
  if (stop)
    return { x: stop.x, y: stop.y, heading: stop.heading, width: stop.width };
}

export async function cityRoute(
  start: Pin,
  end: Pin,
  signal: AbortSignal,
): Promise<LanePoint[] | undefined> {
  const nearby: Projection[] = [];
  const roads = await load(signal),
    a = locate(roads, start),
    b = locate(roads, end, nearby);
  if (!a || !b) return;
  return search(roads, a, b, signal, nearby, end);
}
