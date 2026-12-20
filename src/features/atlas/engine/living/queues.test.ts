import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { tours } from "../../quick-tours";
import { network } from "./network";
import { simulation } from "./simulation";
import { overlaps } from "./spacing";

const graph = network(
  JSON.parse(readFileSync("public/atlas/life.json", "utf8")),
);
for (const street of [
  "Residential · zebra",
  "Outer Ring Road · buses",
  "Service Road · crossing",
]) {
  it.each(["08:35", "13:35", "19:35"])(
    street + " at %s IST clears traffic without contact",
    (hour) => {
      const start = tours.find((t) => t.name === street)!;
      const view = {
        x: start.x,
        y: start.y,
        height: 1.7,
        heading: start.bearing,
        walk: false,
        ms: Date.parse("2026-12-18T" + hour + "+05:30"),
        profile: "Weekday" as const,
        rain: false,
        density: 100,
        compact: false,
        eco: false,
        replay: 0,
      };
      const sim = simulation(graph);
      const stops = new Map<number, number>(),
        departures = new Set<number>(),
        discharged = new Set<number>();
      const first = new Map<number, number>();
      const arm = new Map<number, number>();
      const exits = new Set<number>();
      const buses = new Set<number>();
      let longest = 0,
        peak = 0,
        contacts = 0,
        red = 0,
        braking = 0;
      const previous = new Map<number, number>();
      for (let t = 0; t < 300; t++) {
        const { actors } = sim.advance(view, 0.2);
        const near = actors.filter(
          (a) => (a.x - view.x) ** 2 + (a.y - view.y) ** 2 <= 80 ** 2,
        );
        let queue = 0;
        for (const [i, a] of near.entries()) {
          if (!a.motor) continue;
          for (const [j, b] of near.entries())
            if (
              (!b.motor || j < i) &&
              Math.abs(a.x - b.x) < 15 &&
              Math.abs(a.y - b.y) < 15 &&
              overlaps(a, b)
            )
              contacts++;
          if (a.edge.id >= 0) {
            if (!arm.has(a.id)) arm.set(a.id, a.edge.id);
            else if (a.edge.id !== arm.get(a.id) && a.s > a.length / 2)
              exits.add(a.id);
          }
          if (!first.has(a.id)) first.set(a.id, a.travel);
          if (a.travel - first.get(a.id)! >= 30) departures.add(a.id);
          if ((previous.get(a.id) ?? 0) - a.speed > 0.4) braking++;
          previous.set(a.id, a.speed);
          if (a.speed < 0.075 && !a.pause) {
            queue++;
            if (a.kind === "bus" || a.kind === "ebus" || a.kind === "airport")
              buses.add(a.id);
            if (Number.isFinite(a.redGap)) red++;
            if (!stops.has(a.id)) stops.set(a.id, t);
            longest = Math.max(longest, t - stops.get(a.id)! + 1);
          } else if (a.speed > 1 && stops.delete(a.id)) discharged.add(a.id);
        }
        peak = Math.max(queue, peak);
      }
      const sample = {
        street,
        hour,
        contacts,
        peak,
        longest: longest / 5,
        passed30m: departures.size,
        released: discharged.size,
        clearedEdge: exits.size,
        stoppedBuses: buses.size,
        redSamples: red,
        braking,
      };
      if (process.env.ATLAS_TRACES) console.table([sample]);
      expect(contacts, JSON.stringify(sample)).toBe(0);
      expect(departures.size).toBeGreaterThan(0);
      expect(discharged.size).toBeGreaterThan(0);
      expect(exits.size).toBeGreaterThan(0);
      expect(sample.longest).toBeLessThan(52);
      if (street === "Service Road · crossing") expect(red).toBeGreaterThan(0);
    },
    15000,
  );
}
