import { cabinLayout } from "./cabin";
import { it, expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import {
  fleetStyle,
  passengerCars,
  fleetKinds,
  fleetAsset,
} from "./fleet-style";
import { chassis } from "./chassis";
import type { Actor } from "./types";

it("keeps each fleet body inside its navigation footprint", () => {
  const paths = readdirSync("public/atlas").filter(
    (path) => path.startsWith("fleet-") && path.endsWith(".glb"),
  );
  expect(paths).toHaveLength(37);
  expect(fleetKinds.map((k) => fleetAsset(k) + ".glb").sort()).toEqual(
    [...paths, "rickshaw.glb", "rickshaw-electric.glb"].sort(),
  );
  for (const path of paths) {
    const data = readFileSync("public/atlas/" + path);
    const doc = JSON.parse(
      data.toString("utf8", 20, 20 + data.readUint32LE(12)),
    );
    const { min, max } =
      doc.accessors[doc.meshes[0].primitives[0].attributes.POSITION];
    const spec = fleetStyle(path.slice(6, -4), 123);
    expect(2 * Math.max(-min[1], max[1]), path).toBeLessThanOrEqual(
      spec.length + 0.001,
    );
    expect(2 * Math.max(-min[0], max[0]), path).toBeLessThanOrEqual(
      spec.width + 0.001,
    );
    expect(max[2], path).toBeLessThanOrEqual(spec.height + 0.001);
  }
});
it("uses stable paint with distinct emergency, taxi, passenger and electric schemes", () => {
  expect(fleetStyle("taxi", 0)).toEqual(fleetStyle("taxi", 0));
  expect(
    new Set(
      ["taxi", "scooter", "eauto", "ambulance"].map(
        (name) => fleetStyle(name, 123).color,
      ),
    ).size,
  ).toBe(4);
  expect(fleetStyle("ev", 1).color).not.toBe(fleetStyle("ev", 2).color);
});
it("leans two-wheelers into bends, without drifting when parked", () => {
  const actor: Actor = {
    id: 1,
    seed: 8,
    kind: "bike",
    group: 0,
    x: 0,
    y: 0,
    z: 0,
    yaw: 0,
    pitch: 0,
    turn: 0.5,
    braking: false,
    travel: 24,
    speed: 6,
  };
  function lean(kind: string, yaw: number, speed = 6) {
    const drive = chassis();
    const a = { ...actor, kind, speed };
    drive(a, 0, () => 0);
    for (let i = 1; i <= 20; i++) {
      a.yaw = (i * yaw) / 20;
      a.travel += speed / 60;
      drive(a, i / 60, () => 0);
    }
    return drive(a, 0.35, () => 0).bank;
  }
  expect(lean("bike", 0.5)).toBeLessThan(0);
  expect(lean("bike", -0.5)).toBeGreaterThan(0);
  expect(lean("taxi", 0.5)).toBeCloseTo(0);
  expect(lean("bike", 0, 0)).toBeCloseTo(0);
});

it("sets driver eye height inside the passenger glass and below each roof", () => {
  for (const kind of passengerCars) {
    const { height } = fleetStyle(kind, 0);
    const layout = cabinLayout(kind, height);
    if (!layout) throw Error("Missing passenger layout");
    const { sill, head, seat } = layout;
    const roof =
      height -
      (["taxi", "cab"].includes(kind)
        ? 0.1
        : ["suv", "crossover", "offroad"].includes(kind)
          ? 0.04
          : 0.006);
    expect(head - 0.13).toBeGreaterThan(sill);
    expect(head + 0.13).toBeLessThan(roof);
    expect(seat).toBeGreaterThan(0);
    expect(seat).toBeLessThan(0.35);
  }
  expect(cabinLayout("bus", 3.31)).toBeUndefined();
});
