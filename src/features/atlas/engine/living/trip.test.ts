import { it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { distance, network } from "./network";
import { simulation } from "./simulation";
import { isAuto, passengerCars } from "./fleet-style";
import { planTrip, reachableStops } from "./trip";
import type { Frame } from "./types";
const roads = network(
  JSON.parse(readFileSync("public/atlas/life.json", "utf8")),
);
function setup(x = -1041.88, y = 203.01, heading = 249) {
  const view: Frame = {
    x,
    y,
    heading,
    height: 1.7,
    walk: true,
    ms: Date.parse("2026-12-18T08:35+05:30"),
    profile: "Calendar",
    rain: false,
    density: 100,
    compact: false,
    eco: false,
    replay: 0,
  };
  const sim = simulation(roads);
  const cars = sim
    .advance(view, 0.2)
    .actors.filter(
      (a) => a.target && (isAuto(a.kind) || passengerCars.has(a.kind)),
    )
    .sort((a, b) => distance(view, a) - distance(view, b));
  return { cars, sim, view };
}
it("routes a real passenger car across linked HSR lanes, then holds for exit", () => {
  const {
    cars: [a],
    sim,
    view,
  } = setup();
  const stops = reachableStops(roads, a);
  expect(stops.length).toBeGreaterThan(0);
  const trip = planTrip(roads, a, stops[0])!;
  expect(trip.gap).toBeLessThan(0.1);
  expect(planTrip(roads, a, { x: 2048, y: -2048 })).toBeUndefined();
  expect(a.trip).toBe(trip);
  view.drive = { id: a.id, pedal: 1 };
  const edges = new Set<number>();
  for (let i = 0; i < 300 && !trip.arrived; i++) {
    const previous = trip.remaining;
    view.x = a.x;
    view.y = a.y;
    edges.add(a.edge.id);
    sim.advance(view, 0.2);
    expect(trip.remaining).toBeLessThanOrEqual(previous + 0.01);
  }
  expect(trip.arrived).toBe(true);
  expect(edges.size).toBeGreaterThan(1);
  expect(distance(a, stops[0])).toBeLessThan(0.15);
  const end = a.travel;
  for (let i = 0; i < 15; i++) sim.advance(view, 0.2);
  expect(a.travel).toBe(end);
  expect(a.speed).toBe(0);
});
it("plans legal through routes for HSR autos", () => {
  const { cars } = setup(177.18, -45.12, 354);
  const autos = cars.filter((a) => isAuto(a.kind));
  expect(autos.length).toBeGreaterThan(0);
  for (const a of autos) {
    for (const p of reachableStops(roads, a)) {
      const trip = planTrip(roads, a, p)!;
      for (const [id, edge] of trip.turns) {
        if (id >= 0) expect(roads.edges[id].next).toContain(edge.id);
        expect(edge.width).toBeGreaterThanOrEqual(5.6);
      }
    }
  }
});
it("delivers an auto through active traffic after a hold", () => {
  const { cars, view, sim } = setup(177.18, -45.12, 354);
  for (let i = 0; i < 30; i++) sim.advance(view, 0.2);
  const a = cars.find((a) => isAuto(a.kind) && distance(view, a) < 24)!;
  expect(a).toBeDefined();
  expect(planTrip(roads, a, { x: a.x, y: a.y })).toBeUndefined();
  view.drive = { id: a.id, pedal: -1 };
  function tick() {
    view.x = a.x;
    view.y = a.y;
    sim.advance(view, 0.2);
  }
  for (let i = 0; i < 16; i++) tick();
  const stop = reachableStops(roads, a)[0];
  expect(stop).toBeDefined();
  const trip = planTrip(roads, a, stop)!;
  view.drive.pedal = 0;
  for (let i = 0; i < 300 && !trip.arrived; i++) tick();
  expect(trip.arrived).toBe(true);
  expect(distance(a, stop)).toBeLessThan(0.12);
});
