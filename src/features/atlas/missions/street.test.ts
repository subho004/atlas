import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { shortlist, habitats } from "../engine/living/birds-sites";
import { sampleBird, bird, moveBird } from "../engine/living/birds-flight";
import { network } from "../engine/living/network";
import { simulation } from "../engine/living/simulation";
import { observations } from "../engine/living/observations";
import { sightings, street } from "./street";
import { subscribe } from "./events";

const graph = network(
  JSON.parse(readFileSync("public/atlas/life.json", "utf8")),
);
const fixtures = JSON.parse(
  readFileSync("public/atlas/tiles/fixtures.json", "utf8"),
);

it("provides a local viewpoint for every portable street mission", () => {
  for (const m of street) expect(m.area, m.id).toBeDefined();
});

const views = [
  ...new Map([...sightings.values()].map((v) => [v.name + v.time, v])).values(),
];
it.each(views)(
  "can observe the suggested street actors at $name $time",
  ({ name, time, x, y, bearing }) => {
    const sim = simulation(graph, fixtures);
    const frame = {
      x,
      y,
      heading: bearing,
      height: 1.7,
      walk: true,
      ms: Date.parse("2026-12-18T" + time + ":00+05:30"),
      profile: "Weekday" as const,
      rain: false,
      density: 100,
      compact: false,
      eco: false,
      replay: 0,
    };
    const yaw = (bearing * Math.PI) / 180;
    const see = observations((p, _, range) => {
      const dx = p.x - x,
        dy = p.y - y,
        d = Math.hypot(dx, dy);
      return (
        d > 1 && d < range && dx * Math.sin(yaw) + dy * Math.cos(yaw) > 0.86 * d
      );
    });
    const pending = new Set(
      [...sightings]
        .filter(([, p]) => p.name === name && p.time === time)
        .map(([step]) => step.any[0].event + ":" + step.any[0].value),
    );
    const stop = subscribe((e) =>
      pending.delete(
        e.event + ":" + (e.event === "bird" ? undefined : e.value),
      ),
    );
    try {
      const birds =
        name === "Park · birds"
          ? shortlist(
              habitats(
                JSON.parse(
                  readFileSync("public/atlas/bird-sites.json", "utf8"),
                ),
                () => 0,
              ),
              frame,
              1,
            ).map((site) => bird(site, 0, false))
          : [];
      for (let j = 0; j < 45 && pending.size; j++) {
        const { actors } = sim.advance(frame, 0.2);
        for (const a of actors) see.actor(a, a);
        for (const b of birds) {
          moveBird(b, j * 0.2, frame, actors, false);
          see.bird(sampleBird(b, j * 0.2), b.site.crow);
        }
        see.end();
      }
      expect([...pending]).toEqual([]);
    } finally {
      stop();
    }
  },
);
