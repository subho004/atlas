import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { walkViews } from "../../walk-views";
import { axles } from "./fleet-style";
import { chassis } from "./chassis";
import { steeringYaw } from "./steering";
import { angle, at, connect, network } from "./network";
import { interpolate, simulation } from "./simulation";
import type { Frame } from "./types";

it("holds steering through the 19th Main bend and limits rear axle scrub", () => {
  const { x, y, bearing } = walkViews[2];
  const view: Frame = {
    x,
    y,
    height: 1.7,
    heading: bearing,
    walk: true,
    ms: Date.parse("2026-12-18T11:35:00+05:30"),
    manual: true,
    profile: "Weekday",
    rain: false,
    density: 100,
    compact: false,
    eco: false,
    replay: 0,
  };
  const sim = simulation(
    network(JSON.parse(readFileSync("public/atlas/life.json", "utf8"))),
  );
  const solve = chassis(),
    rear = axles("hatch").rear;
  let previous: ReturnType<typeof interpolate> | undefined,
    peak = 0,
    slip = 0,
    peakYaw = 0,
    turn = 0,
    minLock = Infinity;
  for (let frame = 1; frame <= 420; frame++) {
    const { actors, alpha, seconds } = sim.advance(view, 1 / 60);
    const car = actors.find((a) => a.id === 1);
    if (!car || car.kind !== "hatch") throw Error("Missing reference car");
    const pose = interpolate(car, alpha);
    const yaw = pose.yaw;
    pose.yaw = steeringYaw(
      car,
      alpha,
      pose.yaw,
      previous?.yaw ?? pose.yaw,
      1 / 60,
    );
    const shift =
      Math.hypot(car.length, car.width) *
      Math.abs(Math.sin((yaw - pose.yaw) * 0.5));
    expect(shift).toBeLessThanOrEqual(0.2);
    const travel =
      car.previousTravel + alpha * (car.travel - car.previousTravel);
    const { steer } = solve({ ...car, ...pose, travel }, seconds, () => 0);
    if (seconds >= 1.9 && seconds <= 2.25)
      minLock = Math.min(minLock, Math.max(...steer.map(Math.abs)));
    if (previous) {
      const delta = angle(pose.yaw - previous.yaw),
        mid = previous.yaw + delta * 0.5;
      const side =
        (pose.x - previous.x) * Math.cos(mid) +
        (pose.y - previous.y) * Math.sin(mid);
      const lateral = Math.abs(side - 2 * rear * Math.sin(delta * 0.5));
      slip += lateral;
      peak = Math.max(peak, lateral * 60);
      peakYaw = Math.max(peakYaw, Math.abs(delta) * 60);
      turn += delta;
    }
    previous = pose;
  }
  expect(Math.abs(turn)).toBeGreaterThan(1);
  // The sampled chord headings alone produce 3.2 rad/s, 4.05 m/s lateral speed and 2.17 m of scrub.
  expect(peakYaw).toBeLessThan(3);
  expect(minLock).toBeGreaterThan(0.6);
  expect(peak).toBeLessThan(3.4);
  expect(slip).toBeLessThan(2);
});

it("preserves reservation chords and wraps a southbound turn smoothly through π", () => {
  const { edges } = network([
    [
      0,
      0,
      8,
      [
        [0.8, 5],
        [0, 0],
      ],
      [1],
    ],
    [
      0,
      0,
      8,
      [
        [0, -5],
        [0.8, -10],
      ],
      [],
    ],
  ]);
  const e = connect(edges[0], edges[1]);
  expect(at(e, 0, true).yaw).toBeCloseTo(at(edges[0], edges[0].length).yaw, 8);
  expect(angle(at(e, e.length, true).yaw - at(edges[1], 0).yaw)).toBeCloseTo(
    0,
    8,
  );
  for (const s of e.ends.slice(1, -1)) {
    const before = at(e, s - 1e-6, true),
      after = at(e, s + 1e-6, true);
    expect(Math.abs(after.yaw - before.yaw)).toBeLessThan(1e-5);
    expect(Math.abs(after.yaw)).toBeGreaterThan(2.9);
    const reserved = at(e, s + 1e-6);
    expect(reserved.x).toEqual(after.x);
    expect(reserved.y).toEqual(after.y);
  }
});
