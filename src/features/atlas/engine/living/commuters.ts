import { at, distance, type Network } from "./network";
import { destinationOn, visitingTime, type Stop } from "./destinations";
import type { Candidate } from "./population";
import { hash, random, type Plan } from "./schedule";
import type { Point } from "./types";

// Reconstruct a few arrivals on first entry only. Ordinary walkers join
// the same line thereafter. Every slot goes through the usual spawn checks.
export function commuters(net: Network, center: Point, p: Plan) {
  const platforms = new Map<string, Candidate & { boarding: Stop }>();
  for (const id of net.nearby(center, 65)) {
    const edge = net.edges[id];

    const site = destinationOn(edge);
    if (
      !site ||
      site.purpose === "photo" ||
      !visitingTime(p, site.purpose) ||
      site.s < 2.6
    )
      continue;
    const d = distance(site, center);
    if (d > 65) continue;
    const lane = hash(p.salt + site.x * 173 + site.y);
    const key = site.x + "," + site.y;
    // Some station approaches terminate at a gate. Require a connected
    // reverse footway for the return trip and prefer through paths.
    if (
      !edge.next.length &&
      ![net.edges[id - 1], net.edges[id + 1]].some(
        (b) =>
          b &&
          b.kind === 1 &&
          b.next.length &&
          distance(at(edge, 0), at(b, b.length)) < 0.04 &&
          distance(at(edge, edge.length), at(b, 0)) < 0.04,
      )
    )
      continue;
    const previous = platforms.get(key);
    if (
      previous &&
      previous.boarding.gap + (previous.edge.next.length ? 0 : 5) <=
        site.gap + (edge.next.length ? 0 : 5)
    )
      continue;
    platforms.set(key, {
      edge,
      lane,
      seed: lane,
      group: 0,
      member: 0,
      d,
      s: site.s,
      boarding: site,
    });
  }
  const arrivals: Candidate[] = [];
  for (const c of platforms.values()) {
    const site = c.boarding;
    const demand = Math.min(
      3,
      Math.floor(
        (p.rush ? 2.6 : p.hour < 5 ? 0.2 : 1.35) * p.density + random(c.lane),
      ),
    );
    for (let i = 0; i < demand && arrivals.length < 8; i++) {
      const stop = site.s - i * 1.05;
      const s = stop - 1.2 - i * 0.7;
      if (s < 0.4) break;
      const d = distance(at(c.edge, s), center);
      const seed = hash(c.lane + i);
      arrivals.push({ ...c, s, d, seed, boarding: { ...site, s: stop } });
    }
  }
  return arrivals;
}
