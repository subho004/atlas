import { at, distance, type Network, type Edge } from "./network";
import { demand, hash, random, zones, type Plan } from "./schedule";
import type { Actor, Frame, Point } from "./types";

// At city scale the graph only supplies lengths and representative directed
// lanes. No paths, collisions, rig updates or individual pedestrian records.
export function districtFlow(net: Network) {
  let center: Point | undefined;
  const roads = zones.map(() => 0),
    verges = zones.map(() => 0);
  let samples: Edge[] = [];
  const fleet: Actor[] = [];
  const result = { people: 0, motors: 0, vehicles: [] as Actor[] };
  let lastCap = 0,
    last = -Infinity,
    prior: Plan | undefined;
  function survey(view: Frame) {
    center = { x: view.x, y: view.y };
    roads.fill(0);
    verges.fill(0);
    samples = [];
    for (const id of net.nearby(center, 790)) {
      const edge = net.edges[id];
      if (edge.kind > 1 || distance(at(edge, edge.length * 0.5), center) > 790)
        continue;
      if (edge.kind === 1) verges[edge.zone] += edge.length;
      else {
        roads[edge.zone] += edge.length;
        if (edge.length >= 45 && edge.width >= 5.6) samples.push(edge);
      }
    }
    samples.sort((a, b) => hash(a.id) - hash(b.id));
    samples.length = Math.min(500, samples.length);
  }
  return (view: Frame, plan: Plan, seconds: number) => {
    if (!center || distance(view, center) > 160) {
      survey(view);
      last = -Infinity;
    }
    const cap = view.eco ? 60 : view.compact ? 100 : 210;
    if (
      cap === lastCap &&
      seconds >= last &&
      seconds - last < 0.16 &&
      prior === plan
    )
      return result;
    lastCap = cap;
    last = seconds;
    prior = plan;
    result.people = result.motors = 0;
    for (let z = 0; z < zones.length; z++) {
      const weight = z === 0 ? net.settlement : 1;
      result.people += Math.round(
        (verges[z] * demand(plan, z, false) * weight) / 22,
      );
      result.motors += Math.round(
        (roads[z] * demand(plan, z, true) * Math.sqrt(weight)) / 43,
      );
    }
    const visible = result.vehicles;
    visible.length = 0;

    for (const edge of samples) {
      if (visible.length >= cap || visible.length >= result.motors) break;
      const seed = hash(edge.id + 347);
      if (random(seed) >= demand(plan, edge.zone, true) * 0.46) continue;
      const a = (fleet[visible.length] ??= {
        id: -1,
        group: 0,
        seed,
        kind: "hatch",
        x: 0,
        y: 0,
        z: 0,
        yaw: 0,
        pitch: 0,
        turn: 0,
        travel: 0,
        speed: 0,
        braking: false,
      });
      a.seed = seed;
      a.kind =
        edge.width >= 8 && seed % 9 === 0 && plan.hour >= 5.5 && plan.hour < 23
          ? "bus"
          : seed % 2
            ? "hatch"
            : "sedan";
      const s =
        (seconds * (4 + random(seed + 1) * 3) +
          random(seed + 2) * edge.length) %
        edge.length;
      const pos = at(edge, s);
      a.x = pos.x;
      a.y = pos.y;
      a.yaw = pos.yaw;
      visible.push(a);
    }
    return result;
  };
}
