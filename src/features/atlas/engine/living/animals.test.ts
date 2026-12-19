import { overlaps } from "./spacing";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { walkViews } from "../../walk-views";
import { footprint, isAnimal } from "./animals";
import { network } from "./network";
import { simulation } from "./simulation";
import type { Frame } from "./types";

const graph = network(
  JSON.parse(readFileSync("public/atlas/life.json", "utf8")),
);
function view(index: number, time: string): Frame {
  const { x, y, bearing } = walkViews[index];
  return {
    x,
    y,
    heading: bearing,
    height: 1.7,
    walk: true,
    ms: Date.parse("2026-12-18T" + time + ":00+05:30"),
    profile: "Weekday",
    rain: false,
    density: 100,
    compact: false,
    eco: false,
    replay: 0,
  };
}
it.each([
  [0, "11:05", "cat"],
  [5, "07:20", "cow"],
  [5, "07:20", "goat"],
  [7, "11:35", "cow"],
] as const)(
  "keeps %i at %s facing forward through turns (%s)",
  (index, time, kind) => {
    const sim = simulation(graph),
      frame = view(index, time);
    const first = sim.advance(frame, 0).actors.find((a) => a.kind === kind)!;
    expect(first).toMatchObject(footprint(kind, first.seed));
    const id = first.id;
    let total = 0,
      backslide = 0,
      misplaced = false,
      peak = 0;
    for (let tick = 0; tick < 800; tick++) {
      const actors = sim.advance(frame, 0.05).actors;
      let count = 0;
      for (const a of actors) {
        if (!isAnimal(a.kind)) continue;
        count++;
        if (
          a.edge.kind === 3 ||
          ((a.kind === "cow" || a.kind === "goat") &&
            (a.edge.kind === 2
              ? a.edge.width < 1.5 || a.target?.kind !== 1
              : a.edge.kind !== 1 || a.edge.zone !== 0))
        )
          misplaced = true;
        if (a.id !== id) continue;
        const forward =
          (a.y - a.oldY) * Math.cos(a.yaw) - (a.x - a.oldX) * Math.sin(a.yaw);
        backslide += Math.max(0, -forward);
        total += forward;
      }
      peak = Math.max(peak, count);
    }
    expect(peak).toBeLessThanOrEqual(4);
    expect(misplaced).toBe(false);
    expect(backslide).toBeLessThan(0.002);
    expect(total).toBeGreaterThan(4);
  },
);
it("replays the same families and applies the density, device and weather limits", () => {
  function sample(changes: Partial<Frame> = {}) {
    const frame = { ...view(5, "07:20"), ...changes };
    return simulation(graph)
      .advance(frame, 0)
      .actors.filter((a) => isAnimal(a.kind))
      .map((a) => [a.kind, a.x, a.y, a.seed]);
  }
  const morning = sample();
  expect(morning.length).toBeGreaterThanOrEqual(2);
  expect(sample()).toEqual(morning);
  expect(sample({ density: 0 })).toHaveLength(0);
  expect(sample({ eco: true }).length).toBeLessThanOrEqual(1);
  expect(sample({ compact: true }).length).toBeLessThanOrEqual(2);
  for (const animals of [sample({ rain: true }), sample(view(5, "22:20"))]) {
    expect(animals.every(([kind]) => kind === "dog" || kind === "cat")).toBe(
      true,
    );
  }
});

it("checks a small cat nose to tail even beside a pedestrian", () => {
  const cat = { x: 0, y: 0, width: 0.17, length: 0.54, yaw: 0 };
  const person = { x: 0, y: 0.49, width: 0.47, length: 0.46, yaw: 0 };
  expect(overlaps(cat, person)).toBe(true);
  expect(overlaps(cat, { ...person, x: 0.41, y: 0 })).toBe(false);
});

it("clears a morning zebra with the original cow and nearby braking traffic", () => {
  const sim = simulation(graph);
  const frame = {
    ...view(0, "08:15"),
    x: -1573.768,
    y: 169.226,
    heading: 178.5,
  };
  const cow = sim.advance(frame, 0).actors.find((a) => a.kind === "cow");
  if (!cow) throw Error("Missing morning herd");
  let crossing = 0,
    braking = 0;
  for (let tick = 1; tick < 271; tick++) {
    const actors = sim.advance(frame, 0.05).actors;
    if (cow.edge.kind !== 2) continue;
    crossing++;
    for (const actor of actors) {
      if (!actor.motor) continue;
      if (overlaps(actor, cow)) throw Error("Unsafe tail clearance at " + tick);
      if (Math.hypot(actor.x - cow.x, actor.y - cow.y) < 10 && actor.braking)
        braking++;
    }
  }
  expect(crossing).toBeGreaterThan(60);
  expect(braking).toBeGreaterThan(0);
  expect(cow.edge.kind).toBe(1);
  expect(cow.s).toBeGreaterThan(0);
});
