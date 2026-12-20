import { readFileSync } from "node:fs";
import { emit } from "../../missions/events";
import { expect, it, vi } from "vitest";
import { walkViews } from "../../walk-views";
import { network } from "../living/network";
import { simulation } from "../living/simulation";
import { overlaps, playerBox } from "../living/spacing";
import type { Frame } from "../living/types";
import { createNavigation } from "./index";
import type { District } from "./obstacles";
import { vehicleCamera } from "./ride";

vi.mock("../../missions/events", () => ({ emit: vi.fn() }));

it("requires actual continuous road travel and a voluntary exit", async () => {
  const { nav, tick, snapshot } = await route(false);
  const events = vi.mocked(emit);
  events.mockClear();
  try {
    snapshot().enter();
    expect(events).toHaveBeenCalledWith("board", { value: "car" });
    snapshot().exit();
    expect(events).not.toHaveBeenCalledWith("journey", expect.anything());
    snapshot().enter();
    for (let i = 0; i < 180; i++) tick();
    snapshot().exit();
    snapshot().exit();
    const completed = events.mock.calls.filter(([type]) => type === "journey");
    expect(completed).toHaveLength(1);
    expect(completed[0][1]?.amount).toBeGreaterThanOrEqual(25);
  } finally {
    nav.destroy();
  }
}, 15000);

const testPoint = walkViews.find(
  (view) => view.name === "Outer Ring Road · buses",
);
const net = network(JSON.parse(readFileSync("public/atlas/life.json", "utf8")));
const district: District = {
  ...JSON.parse(readFileSync("public/atlas/data.json", "utf8")),
  deck: JSON.parse(readFileSync("public/atlas/metro.json", "utf8")),
  trunks: JSON.parse(readFileSync("public/atlas/tiles/trees.json", "utf8")),
  fixtures: JSON.parse(
    readFileSync("public/atlas/tiles/fixtures.json", "utf8"),
  ),
  poles: JSON.parse(readFileSync("public/atlas/tiles/poles.json", "utf8")),
};

async function route(compact: boolean) {
  if (!testPoint) throw new Error("Missing Outer Ring Road view");
  const sim = simulation(net);
  const nav = createNavigation(
    document.createElement("canvas"),
    district,
    undefined,
    sim.blocks,
  );
  await nav.mode(true);
  nav.go(testPoint.x, testPoint.y, testPoint.bearing);
  function tick(dt = 0.1, replay = 0, narrow = compact, eco = false) {
    const m = nav.update(dt);
    const view: Frame = {
      x: m.x,
      y: m.y,
      height: m.z - m.feetZ,
      heading: m.heading,
      drive: m.drive,
      walk: true,
      compact: narrow,
      eco,
      replay,
      ms: Date.parse("2026-12-18T08:35:00+05:30"),
      profile: "Calendar",
      rain: false,
      density: 100,
      footBlocked: nav.footBlocked,
    };
    const traffic = sim.advance(view, dt);
    nav.ride.observe(traffic, dt);
    return traffic;
  }
  tick(0.2);
  return { nav, tick, snapshot: nav.ride.snapshot };
}

it.each([false, true])(
  "boards real traffic, brakes, leaves on a clear verge and tracks the departing car (compact %s)",
  async (compact) => {
    const { nav, tick, snapshot } = await route(compact);
    try {
      expect(snapshot()).toMatchObject({
        riding: false,
        available: true,
        source: undefined,
      });
      snapshot().enter();
      const id = snapshot().source?.id;
      expect(id).toBeDefined();
      snapshot().release();
      const { actors } = tick();
      const car = actors.find((a) => a.id === id);
      if (!car) throw new Error("Lost the occupied car");
      expect(car.kind).toBe("sedan");
      const bus = actors.find((a) => a.length > 5);
      if (!bus) throw new Error("Missing Outer Ring Road bus");
      expect(nav.ride.cameraBlocked(bus.x, bus.y, 0.25)).toBe(true);
      for (let i = 0; i < 20; i++) tick();
      expect(car.travel).toBeGreaterThan(5);
      const cruise = car.speed;
      window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyW" }));
      for (let i = 0; i < 15; i++) tick();
      expect(car.speed).toBeGreaterThan(cruise);
      window.dispatchEvent(new KeyboardEvent("keyup", { code: "KeyW" }));
      window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyS" }));
      for (let i = 0; i < 20; i++) tick();
      expect(car.speed).toBe(0);
      expect(car.braking).toBe(true);
      window.dispatchEvent(new KeyboardEvent("keyup", { code: "KeyS" }));
      expect(emit).toHaveBeenCalledWith("driving", { value: "brake" });
      tick();
      expect(emit).toHaveBeenCalledWith("driving", { value: "release" });
      snapshot().brake(true);
      for (let i = 0; i < 55; i++) tick();
      expect(car.speed).toBe(0);
      expect(car.waiting).toBe(0);
      window.dispatchEvent(new Event("blur"));
      expect(nav.update(0).drive?.pedal).toBe(0);
      const stopped = car.travel;
      // A cross street can hold the queue again after we release the brake.
      for (let i = 0; i < 120; i++) tick();
      expect(car.travel - stopped).toBeGreaterThan(10);
      const seat = nav.update(0);
      expect(seat).toMatchObject({
        x: snapshot().source?.x,
        y: snapshot().source?.y,
        drive: { id },
      });
      snapshot().exit();
      const verge = nav.update(0);
      expect(verge.drive).toBeUndefined();
      expect(nav.footBlocked(verge.x, verge.y, 0.32)).toBe(false);
      expect(tick(0).actors.some((a) => overlaps(a, playerBox(verge)))).toBe(
        false,
      );
      const start = car.travel;
      for (let i = 0; i < 80; i++) tick();
      expect(car.travel - start).toBeGreaterThan(8);
      expect(snapshot().source?.id).toBe(id);
      expect(nav.update(0)).toMatchObject({ x: verge.x, y: verge.y });
      snapshot().release();
      expect(snapshot().source).toBeUndefined();
    } finally {
      nav.destroy();
    }
  },
  15000,
);

it("detaches from pooled actors on replay, teleport and flight", async () => {
  const { nav, tick, snapshot } = await route(false);
  try {
    snapshot().enter();
    expect(snapshot().riding).toBe(true);
    vi.mocked(emit).mockClear();
    tick(0.1, 1);
    expect(emit).toHaveBeenCalledWith("exit", { value: "interrupted" });
    expect(emit).not.toHaveBeenCalledWith("journey", expect.anything());
    expect(snapshot()).toMatchObject({ riding: false, source: undefined });
    const verge = nav.update(0);
    expect(nav.footBlocked(verge.x, verge.y, 0.32)).toBe(false);
    if (!testPoint) throw new Error("Missing Outer Ring Road view");
    nav.go(testPoint.x, testPoint.y);
    tick(0.2);
    snapshot().enter();
    expect(snapshot().riding).toBe(true);
    nav.go(testPoint.x, testPoint.y);
    expect(snapshot()).toMatchObject({ riding: false, source: undefined });
    tick(0.1, 1);
    snapshot().enter();
    expect(snapshot().riding).toBe(true);
    await nav.mode(false);
    expect(snapshot()).toMatchObject({
      riding: false,
      available: false,
      source: undefined,
    });
  } finally {
    nav.destroy();
  }
});

it("retracts the camera before obstructions and defaults to the roof in tight spaces", () => {
  const car = { x: 4, y: 0, feetZ: 3, heading: 90, orbit: 0 };
  const free = vehicleCamera(car, true, () => false);
  const wall = vehicleCamera(car, true, (x) => x <= -1);
  expect(wall.x).toBeGreaterThan(-1);
  expect(free.x).toBeLessThan(-1);
  expect(vehicleCamera(car, true, () => true)).toEqual(
    vehicleCamera(car, false, () => false),
  );
  expect(vehicleCamera(car, false, () => false).z).toBeGreaterThan(5);
});

it("keeps a ride and its departing radio through resize and Eco changes", async () => {
  const { nav, tick, snapshot } = await route(false);
  try {
    snapshot().enter();
    const id = snapshot().source!.id;
    tick(0.1, 0, true);
    expect(snapshot()).toMatchObject({ riding: true, source: { id } });
    snapshot().exit();
    tick(0.1, 0, false, true);
    expect(snapshot().source?.id).toBe(id);
  } finally {
    nav.destroy();
  }
});
it("keeps the same passenger on a real road to a chosen stop, then releases the vehicle", async () => {
  const { nav, tick, snapshot } = await route(false);
  try {
    snapshot().enter();
    const id = snapshot().source?.id;
    nav.ride.selecting(true);
    for (let i = 0; i < 30; i++) tick();
    const stop = snapshot().suggested!;
    expect(stop).toBeDefined();
    expect(snapshot().routeTo?.(stop.x, stop.y, stop.name)).toBeUndefined();
    expect(snapshot().routeTo?.(9999, 0, "Outside")).toBeTruthy();
    expect(snapshot().destination?.name).toBe(stop.name);
    nav.ride.selecting(false);
    for (let i = 0; i < 650 && !snapshot().destination?.arrived; i++) tick();
    expect(snapshot().destination).toMatchObject({
      remaining: 0,
      arrived: true,
    });
    const car = tick().actors.find((a) => a.id === id)!;
    expect(car.speed).toBe(0);
    expect(Math.hypot(car.x - stop.x, car.y - stop.y)).toBeLessThan(3);
    expect(emit).toHaveBeenCalledWith(
      "destination",
      expect.objectContaining({ tags: ["shortcut"] }),
    );
    expect(emit).toHaveBeenCalledWith(
      "dropoff",
      expect.objectContaining({ tags: ["shortcut"] }),
    );
    snapshot().exit();
    expect(car.trip).toBeUndefined();
    expect(snapshot().destination).toBeUndefined();
  } finally {
    nav.destroy();
  }
}, 15000);

it("distinguishes explicit passenger cancellation from exit cleanup", async () => {
  const { nav, tick, snapshot } = await route(false);
  try {
    snapshot().enter();
    nav.ride.selecting(true);
    for (let i = 0; i < 30; i++) tick();
    const stop = snapshot().suggested!;
    vi.mocked(emit).mockClear();
    snapshot().routeTo?.(stop.x, stop.y, stop.name);
    snapshot().cancelRoute?.();
    snapshot().routeTo?.(stop.x, stop.y, stop.name);
    expect(snapshot().destination).toBeDefined();
    snapshot().exit();
    expect(
      vi.mocked(emit).mock.calls.filter(([type]) => type === "routeCancelled"),
    ).toHaveLength(1);
  } finally {
    nav.destroy();
  }
});

it("stays on the left rear bench through turns, orbit and immediate chase opt-out", () => {
  for (const seatHeading of [0, 45, 90, 180, 270, 359]) {
    const car = {
      x: 12,
      y: -10,
      feetZ: 3,
      heading: seatHeading + 5,
      orbit: 85,
      drive: { seatHeading },
    };
    const view = vehicleCamera(car, false, () => false);
    const angle = (seatHeading * Math.PI) / 180;
    const x = view.x - car.x,
      y = view.y - car.y;
    expect(x * Math.cos(angle) - y * Math.sin(angle)).toBeCloseTo(-0.34);
    expect(x * Math.sin(angle) + y * Math.cos(angle)).toBeCloseTo(-0.59);
    expect(view.z).toBeCloseTo(4.43);
    expect(view.heading).toBeCloseTo((seatHeading + 90) % 360);
    expect(vehicleCamera(car, true, () => false).z).toBeGreaterThan(6);
  }
});
