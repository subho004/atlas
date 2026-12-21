import { expect, it } from "vitest";
import { simulation } from "./simulation";
import { network } from "./network";
import { hire, itinerary } from "./city-drive";

it("holds the occupied auto through a graph swap and brakes at the actual stop", () => {
  const a = hire({ x: 2040, y: 50, heading: 90 });
  const trip = itinerary(a, [a, { x: 2055, y: 50 }, { x: 2055, y: 72 }], {
    x: 2060,
    y: 72,
  });
  if (!trip) throw Error("Missing itinerary");
  const sim = () =>
    simulation(
      network([
        [
          0,
          0,
          5,
          [
            [0, 0],
            [0, 20],
          ],
          [],
        ],
      ]),
    );
  const west = sim(),
    east = sim();
  const drive = { id: a.id, pedal: 0, car: a };
  const frame = () => ({
    x: a.x,
    y: a.y,
    drive,
    ms: 0,
    walk: true,
    height: 1.7,
    heading: 90,
    profile: "Weekday" as const,
    rain: false,
    density: 0,
    compact: false,
    eco: false,
    replay: 0,
  });
  for (let i = 0; i < 400; i++) {
    const current = a.x < 2048 ? west : east;
    expect(current.advance(frame(), 0.05).actors).toEqual([a]);
    if (i === 25) drive.pedal = -1;
    if (i === 60) {
      expect(a.speed).toBe(0);
      drive.pedal = 0;
    }
  }
  expect(trip).toMatchObject({ arrived: true, gap: 5, remaining: 0 });
  expect(a.y).toBeCloseTo(72, 1);
  expect(a.exit).toBe(false);
  expect(
    east.advance({ ...frame(), drive: undefined }, 0.05).actors,
  ).toHaveLength(0);
});

it("makes room for an oncoming van without climbing the kerb or cutting a queue", () => {
  const a = hire({ x: 0, y: 0, heading: 0 });
  const van = hire({ x: 1.05, y: 5, heading: 180 });
  van.width = 1.9;
  van.length = 4.8;
  itinerary(a, [a, { x: 0, y: 24 }], { x: 0, y: 24 });
  const index = simulation(
    network([
      [
        0,
        0,
        5,
        [
          [0, 0],
          [0, 20],
        ],
        [],
      ],
    ]),
  );
  const drive = {
    id: a.id,
    car: a,
    pedal: 0,
    room: (p: { x: number }) => p.x >= -1.18,
  };
  const view = {
    x: 0,
    y: 0,
    drive,
    ms: 0,
    walk: true,
    height: 1.7,
    heading: 0,
    profile: "Weekday" as const,
    rain: false,
    density: 0,
    compact: false,
    eco: false,
    replay: 0,
  };
  const frame = index.advance(view, 0);
  van.pause = 60;
  van.id = 9;
  frame.actors.push(van);
  for (let i = 0; i < 200; i++) {
    index.advance(view, 0.05);
    expect(a.x).toBeGreaterThanOrEqual(-1.18);
  }
  expect(a.y).toBeGreaterThan(10);
});

it.each([22, 24])(
  "waits for a clear exit with room to travel %i m",
  (metres) => {
    const a = hire({ x: 0, y: 0, heading: 0 });
    const trip = itinerary(a, [a, { x: 0, y: 24 }], { x: 0, y: 24 });
    const sim = simulation(
      network([
        [
          0,
          0,
          5,
          [
            [0, 0],
            [0, 24],
          ],
          [],
        ],
      ]),
    );
    const drive = {
      id: a.id,
      car: a,
      pedal: 0,
      ready: (p: { y: number }) => p.y <= metres,
      canAlight: () => false,
    };
    const view = {
      x: 0,
      y: 0,
      drive,
      ms: 0,
      walk: true,
      height: 1.7,
      heading: 0,
      profile: "Weekday" as const,
      rain: false,
      density: 0,
      compact: false,
      eco: false,
      replay: 0,
    };
    for (let i = 0; i < 240; i++) sim.advance(view, 0.05);
    expect(a.y).toBeLessThanOrEqual(metres);
    expect(a.y).toBeGreaterThan(metres - 0.5);
    expect(trip?.arrived).toBe(false);
    drive.canAlight = () => true;
    sim.advance(view, 0.05);
    expect(trip?.arrived).toBe(true);
    expect(trip?.total).toBeCloseTo(a.y);
  },
);
