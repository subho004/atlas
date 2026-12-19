import { z } from "zod";
import { district } from "../../data";
import { readFileSync } from "node:fs";
import { describe, it, expect } from "vitest";
import { waterLevel } from "../hydrology";
import { createNavigation } from "./index";

const lake = {
  ground: Array.from({ length: 129 }, () => Array<number>(129).fill(4)),
  water: [
    [
      [-20, 2],
      [20, 2],
      [20, 40],
      [-20, 40],
    ],
  ],
  roads: [
    {
      line: [
        [-12, 0],
        [12, 0],
      ],
    },
  ],
  buildings: [],
  trunks: [],
};

describe("lake physics", () => {
  it("enters, slows, floats at waist depth, drifts east and walks ashore", async () => {
    const nav = createNavigation(document.createElement("canvas"), lake);
    try {
      await nav.mode(true);
      for (let i = 0; i < 14; i++) nav.update(0.1);
      nav.move(0, 1);
      const first = nav.update(0.1);
      expect(first.speed).toBeGreaterThan(0);
      expect(first.speed).toBeLessThan(2.2);
      expect(first.stride).toBeCloseTo(first.speed * 0.1);
      for (let i = 0; i < 65; i++) nav.update(0.1);
      const swim = nav.update(0.1);
      expect(swim.speed).toBeLessThan(1);
      expect(swim.immersion).toBeGreaterThan(0.95);
      expect(swim.airborne).toBe(0);
      expect(swim.feetZ).toBeCloseTo(
        waterLevel(lake.ground, lake.water[0]) - 0.9,
        1,
      );
      nav.move(0, 0);
      nav.weather(true, 10);
      for (let i = 0; i < 10; i++) nav.update(0.1);
      expect(nav.update(0).x).toBeCloseTo(0.2, 1);
      nav.move(0, -1);
      for (let i = 0; i < 100; i++) nav.update(0.1);
      const exit = nav.update(0.1);
      expect(exit.stride).toBeLessThan(0);
      expect(exit.immersion).toBe(0);
      expect(exit.feetZ).toBe(4);
    } finally {
      nav.destroy();
    }
  });
  it("validates deep spawns and returns to terrain when water is disabled", async () => {
    const nav = createNavigation(document.createElement("canvas"), lake);
    try {
      await expect(nav.swim(0, 0, 0)).rejects.toThrow("deep water");
      await nav.swim(0, 10, 0);
      expect(nav.update(0.1).immersion).toBeGreaterThan(0.98);
      nav.weather(false, 10);
      expect(nav.update(1)).toMatchObject({ immersion: 0, feetZ: 4, speed: 0 });
    } finally {
      nav.destroy();
    }
  });
  it("allows exiting the Agara Lake swim preset over a clear shore", async () => {
    const read = (path: string): unknown =>
      JSON.parse(readFileSync("public/atlas/" + path, "utf8"));
    const nav = createNavigation(document.createElement("canvas"), {
      ...district.parse(read("data.json")),
      fixtures: z
        .array(
          z.tuple([
            z.number(),
            z.number(),
            z.number(),
            z.number(),
            z.number(),
            z.number(),
          ]),
        )
        .parse(read("tiles/fixtures.json")),
      trunks: z.array(z.array(z.number())).parse(read("tiles/trees.json")),
    });
    try {
      await nav.swim(-40.46, 389.16, 135);
      expect(nav.update(0.1).immersion).toBeGreaterThan(0.98);
      nav.move(0, 1);
      for (let i = 0; i < 105; i++) nav.update(0.1);
      expect(nav.update(0.1)).toMatchObject({
        immersion: 0,
        blocked: false,
        airborne: 0,
      });
    } finally {
      nav.destroy();
    }
  });
});

it("orbits in chase walk and recentres on movement", async () => {
  const canvas = document.createElement("canvas");
  canvas.setPointerCapture = () => {};
  const nav = createNavigation(canvas, {
    ...lake,
    buildings: [
      {
        ring: [
          [1, -1],
          [2, -1],
          [2, 1],
          [1, 1],
        ],
        height: 15,
      },
    ],
  });
  try {
    expect(nav.clearance(0, 0, 0.25)).toBe(5);
    expect(nav.clearance(0, 0, 1.5)).toBeGreaterThan(20);
    await nav.mode(true);
    nav.chase(true);
    for (let i = 0; i < 14; i++) nav.update(0.1);
    canvas.dispatchEvent(
      new MouseEvent("pointerdown", { buttons: 2, clientX: 60 }),
    );
    canvas.dispatchEvent(
      new MouseEvent("pointermove", { buttons: 2, clientX: 20 }),
    );
    expect(nav.update(0.1).orbit).toBe(16);
    nav.move(0, 1);
    expect(nav.update(0.1).orbit).toBe(0);
  } finally {
    nav.destroy();
  }
});
