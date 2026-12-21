import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { dayType, shopFraction } from "../shop-hours";
import { network } from "./network";
import { person, demand, schedule } from "./schedule";
import { simulation } from "./simulation";
import type { Frame } from "./types";

const start = Date.parse("2026-12-18T00:00+05:30");
function view(hour: number): Frame {
  return {
    x: 527,
    y: 241,
    height: 1.7,
    heading: 0,
    walk: true,
    ms: start + hour * 3600000,
    profile: "Weekday",
    rain: false,
    density: 100,
    compact: false,
    eco: false,
    replay: 0,
  };
}
const graph = network(
  JSON.parse(readFileSync("public/atlas/life.json", "utf8")),
);

it("shares holiday dates with rail while allowing explicit day overrides", () => {
  const ms = Date.parse("2026-12-25T08:35+05:30");
  const holiday = schedule({ ...view(8), ms, profile: "Calendar" });
  expect(holiday).toMatchObject({
    holiday: true,
    school: false,
    shops: false,
    rush: false,
  });
  expect(dayType(ms, "Weekday")).toBe("Weekday");
  expect(dayType(view(24).ms, "Calendar")).toBe("Weekend");
  expect(shopFraction(8.75, "Weekend")).toBe(0);
  expect(shopFraction(21.75, "Weekend")).toBe(1);
  expect(schedule(view(22))).toMatchObject({ shops: false, dining: true });
});
it("changes local demand within a quarter hour and biases the lunch hour towards dining", () => {
  const dawn = schedule(view(5)),
    later = schedule(view(5.2)),
    noon = schedule(view(13));
  expect(later.salt).toBe(dawn.salt);
  expect(demand(later, 4, false)).toBeGreaterThan(demand(dawn, 4, false));
  expect(demand(noon, 6, false)).toBeGreaterThan(2 * demand(noon, 0, false));
  expect(
    demand(schedule({ ...view(13), season: "Summer" }), 4, false),
  ).toBeLessThan(demand(noon, 4, false));
  expect(demand(schedule(view(0)), 5, true)).toBeCloseTo(
    demand(schedule(view(24)), 5, true),
  );
});
it("runs separate dawn rounds on residential verges and retires workers after their shift", () => {
  const sim = simulation(graph);
  const morning = sim.advance(view(6), 0.1);
  for (const kind of ["milk", "newspaper"]) {
    const workers = morning.actors.filter((a) => a.kind === kind);
    expect(workers.length).toBeGreaterThan(0);
    expect(workers.every((a) => a.goal === 0 && !a.group)).toBe(true);

    expect(
      Array.from({ length: 500 }, (_, i) => person(schedule(view(12)), 0, i)),
    ).not.toContain(kind);
  }
  const vendors = () =>
    morning.actors.filter((a) => a.kind === "milk" || a.kind === "newspaper");
  const stops = new Set<string>();
  for (let i = 0; i < 250; i++) {
    const arriving = vendors().filter((a) => a.pickup - a.s < 0.2);
    sim.advance(view(6), 0.1);
    for (const a of arriving)
      if (a.pause > 0 && a.speed === 0) stops.add(a.kind);
  }
  expect(stops).toEqual(new Set(["milk", "newspaper"]));
  const before = vendors().length;
  for (let i = 0; i < 100; i++) sim.advance(view(8.5), 0.1);
  expect(vendors().length).toBeLessThan(before / 2);
  expect(vendors().every((a) => !Number.isFinite(a.pickup))).toBe(true);
});
it("runs an accelerated day with finite pools, clearing the morning peak without replay", () => {
  const sim = simulation(graph);
  const motors: number[] = [];
  for (let tick = 0; tick <= 480; tick++) {
    const traffic = sim.advance(view(tick / 20), 0.05);
    expect(traffic.pool).toBeLessThan(260);
    if (tick % 20 === 0)
      motors.push(traffic.actors.filter((a) => a.motor).length);
  }
  expect(motors[9]).toBeGreaterThan(motors[3] * 3);
  expect(motors[24]).toBeLessThan(motors[18] / 2);
});
it("switches to lane estimates at city altitude and restores street physics on descent", () => {
  const sim = simulation(graph);
  const high = (h: number) => ({ ...view(h), height: 1600, walk: false });
  const rush = sim.advance(high(8.5), 0.1);
  expect(rush.steps).toBe(0);
  expect(rush.actors).toHaveLength(0);
  const count = rush.flow?.motors ?? 0;
  expect(rush.flow?.vehicles.length).toBeGreaterThan(0);
  expect(
    sim.advance({ ...high(8.5), eco: true }, 0.01).flow?.vehicles.length,
  ).toBeLessThanOrEqual(60);
  const night = sim.advance(high(2), 0.1);
  expect(night.flow?.motors).toBeLessThan(count / 2);
  const eco = sim.advance({ ...high(8.5), eco: true }, 0.1);
  expect(eco.flow?.vehicles.length).toBeLessThanOrEqual(60);
  const street = sim.advance(view(8.5), 0.1);
  expect(street.flow).toBeUndefined();
  expect(street.steps).toBe(2);
  expect(street.actors.length).toBeGreaterThan(0);
});
