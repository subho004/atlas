import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { walkViews } from "../../walk-views";
import { network } from "./network";
import { simulation } from "./simulation";
import { overlaps, space } from "./spacing";
import type { Rider } from "./routing";
import type { Frame } from "./types";

type View = [string, number, number, number];
const historic: View[] = [
  ["Service Road", -1105.43, -1012.39, 349],
  ["Cafés", 497.35, -688.37, 11],
  ["19th Main", 523.13, 234.87, 11],
  ["Residential", 176.36, -49, 354],
  ["Ring Road", -1041.8, 204.18, 249],
];
const soak = process.env.ATLAS_SOAK === "1";
const cameras: View[] = walkViews.map(({ name, x, y, bearing }) => [
  name,
  x,
  y,
  bearing,
]);
const views = process.env.ATLAS_WALK_VIEWS === "1" ? cameras : historic;
const scenarios = [
  { time: "11:59", rain: false },
  ...(soak
    ? [
        { time: "08:35", rain: false },
        { time: "18:15", rain: true },
      ]
    : []),
];
it.each(scenarios)(
  "preserves separation, circulation and reuse at the sampled road viewpoints at $time",
  ({ time, rain }) => {
    const graph = network(
      JSON.parse(readFileSync("public/atlas/life.json", "utf8")),
    );
    const index = space();
    const neighbors: Rider[] = [];
    for (const [name, x, y, heading] of views) {
      const sim = simulation(graph);
      const frame: Frame = {
        x,
        y,
        heading,
        height: 1.7,
        walk: true,
        manual: true,
        ms: Date.parse(`2026-12-18T${time}:00+05:30`),
        profile: "Weekday",
        rain,
        density: 100,
        compact: false,
        eco: false,
        replay: 0,
      };
      const seconds = soak ? 600 : 8;
      let passed = 0,
        high = 0,
        longest = 0,
        movingDrivers = 0,
        samples = 0,
        stalled = 0;
      for (let i = 1; i <= seconds; i++) {
        for (let j = 0; j < 5; j++) sim.advance(frame, 0.2);
        const { actors, pool } = sim.advance(frame, 0);
        high = Math.max(high, pool);
        const nearby = actors.filter((a) => Math.hypot(a.x - x, a.y - y) < 55);
        const drivers = nearby.filter((a) => a.motor),
          walkers = nearby.filter((a) => !a.motor);
        const moving = (list: Rider[]) =>
          list.filter((a) => a.speed > 0.2).length;
        const inMotion = moving(drivers);
        if (inMotion) passed++;
        movingDrivers += inMotion;
        samples += drivers.length;
        for (const driver of drivers)
          longest = Math.max(longest, driver.waiting);
        stalled = Math.max(
          stalled,
          drivers.filter((a) => a.waiting > 80).length,
        );
        if (i % 5 === 0 || i === seconds) {
          index.clear();
          for (const a of actors) {
            for (const b of index.around(a, neighbors))
              if (overlaps(a, b))
                throw Error(
                  name + " " + i + "s overlap " + a.kind + "/" + b.kind,
                );
            index.insert(a);
          }
        }
        if (i === seconds && soak)
          console.info(
            name,
            time,
            i,
            "seconds",
            moving(drivers) + "/" + drivers.length,
            "vehicles",
            moving(walkers) + "/" + walkers.length,
            "people",
            passed,
            "seconds moving",
            stalled,
            "max long waits",
            longest.toFixed(1),
            "seconds longest wait",
            ((movingDrivers / samples) * 100).toFixed(1) + "%",
            "moving vehicle samples",
            high,
            "pool",
          );
      }
      expect(high).toBeLessThanOrEqual(248);
      expect(passed).toBeGreaterThan(seconds * 0.5);
      if (soak) {
        expect(stalled, name).toBe(0);
        expect(movingDrivers, name).toBeGreaterThan(samples * 0.45);
      }
    }
  },
  soak ? 180000 : 10000,
);
