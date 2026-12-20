import { hash } from "./schedule";
import { at, grid, type Edge, type Network } from "./network";
import type { Rider } from "./routing";
import { stopDistance } from "./junctions";

type Approach = { offset: number; main: boolean };

// Group incoming arms transitively by shared legal exits. A crossing in
// plan view (e.g. a flyover) cannot establish connectivity.
export function controls(edges: Edge[]) {
  const incoming = new Map<number, Edge[]>();
  for (const e of edges) {
    if (e.kind !== 0) continue;
    for (const id of e.next) {
      const list = incoming.get(id);
      if (list) list.push(e);
      else incoming.set(id, [e]);
    }
  }
  const lights = new Map<Edge, Approach>();
  for (const arms of incoming.values()) {
    const group = new Set(arms);
    for (const arm of group)
      for (const id of arm.next) {
        const links = incoming.get(id);
        if (links) for (const link of links) group.add(link);
        incoming.delete(id);
      }
    // At shallow forks the lanes can already converge before their
    // trimmed endpoints. Hold the second nose upstream of that pinch.
    if (group.size === 2) {
      const [a, b] = group;
      const one = at(a, a.length),
        two = at(b, b.length);
      if (
        Math.cos(one.yaw - two.yaw) > 0.7 &&
        Math.hypot(one.x - two.x, one.y - two.y) < 5
      )
        a.mergeSetback = b.mergeSetback = 7;
    }
    if (group.size < 3) continue;
    const broad = Array.from(group).filter(
      (e) => e.width >= 7 && e.length >= 8,
    );
    if (broad.length < 2) continue;
    const axis = broad.sort(
      (a, b) => b.width - a.width || a.line.at(-1)![0] - b.line.at(-1)![0],
    )[0];
    const { x, y, yaw } = at(axis, axis.length);
    const main = (e: Edge) =>
      Math.abs(Math.cos(at(e, e.length).yaw - yaw)) >= Math.SQRT1_2;
    if (Array.from(group).every(main)) continue;
    const offset = hash(grid(x, y, 1)) % 52;
    for (const e of group) lights.set(e, { main: main(e), offset });
  }
  return lights;
}

export function phase(light: Approach, seconds: number) {
  const t = (seconds + light.offset + (light.main ? 0 : 22)) % 52;
  const green = light.main ? 25 : 17;
  return t < green ? "green" : t < green + 3 ? "amber" : "red";
}

// The hired auto uses a continuous city itinerary. Match only an aligned
// stop line on its forward path, never the opposite lane or a nearby turn.
export function trafficControl(graph: Network) {
  const lights = controls(graph.edges);
  let origin: { x: number; y: number } | undefined;
  const local: Edge[] = [];
  function approach(a: Rider) {
    if (!origin || (origin.x - a.x) ** 2 + (origin.y - a.y) ** 2 > 24 ** 2) {
      origin = { x: a.x, y: a.y };
      local.length = 0;
      for (const id of graph.nearby(origin, 55)) {
        const edge = graph.edges[id];
        if (lights.has(edge)) local.push(edge);
      }
    }
    let nearest = Infinity;
    let signal: Approach | undefined;
    for (const edge of local) {
      const end = at(edge, edge.length);
      const dx = end.x - a.x,
        dy = end.y - a.y;
      const along = dy * Math.cos(a.yaw) - dx * Math.sin(a.yaw);
      const gap = along - a.length / 2 - 2.25;
      if (
        gap < -0.1 ||
        gap >= nearest ||
        gap > 25 ||
        Math.cos(a.yaw - end.yaw) < 0.93 ||
        Math.abs(dx * Math.cos(a.yaw) + dy * Math.sin(a.yaw)) > 1.8
      )
        continue;
      nearest = gap;
      signal = lights.get(edge);
    }
    return { signal, gap: nearest };
  }
  const maySpawn = (a: Rider) =>
    (!lights.has(a.edge) && !a.edge.mergeSetback) || stopDistance(a) >= 0;
  function gapAtLight(a: Rider, seconds: number, rain: boolean) {
    if (a.committed || a.edge.id < 0) return Infinity;
    const { signal, gap } =
      a.trip && !a.target && a.id === -1
        ? approach(a)
        : { signal: lights.get(a.edge), gap: stopDistance(a) };
    if (!signal || gap > 32 || gap < -0.1) return Infinity;
    const colour = phase(signal, seconds);
    const decel = rain ? 1.9 : 2.6;
    if (
      colour === "green" ||
      (colour === "amber" &&
        !Number.isFinite(a.redGap) &&
        a.speed > 0.5 &&
        gap < a.speed * 0.25 + a.speed ** 2 / (2 * decel))
    )
      return Infinity;
    return Math.max(0, gap);
  }
  return { gapAtLight, maySpawn };
}
