import { badgeSway } from "./poses";
import { expect, it } from "vitest";
import { appearance } from "./people-style";
import { courierKit, services } from "./courier";
import { distantLook } from "./pedestrian-sprites";
import type { Actor } from "./types";

const sample = Array.from({ length: 512 }, (_, i) => i);
it("keeps delivery colours consistent across foot, motorcycle and sprite representations", () => {
  const builds = new Set<string>();
  const seen = new Set<string>();
  for (const seed of sample) {
    const shirt = appearance(seed, "delivery");
    const kit = courierKit(seed);
    seen.add(kit.name);
    builds.add(shirt.profile);
    expect(shirt.pack).toBe(true);
    expect(shirt.height).toBeGreaterThan(1.5);
    expect(services[kit.channel - 1]).toBe(kit);
    expect(shirt.kit).toBe(kit);
    expect(shirt.top).toBe(kit.color);
    const a: Actor = {
      seed,
      kind: "delivery",
      id: 1,
      x: 0,
      y: 0,
      z: 0,
      group: 0,
      pitch: 0,
      yaw: 0,
      turn: 0,
      speed: 1,
      travel: 0,
      braking: false,
    };
    expect(distantLook(a).top).toEqual(
      [1, 3, 5].map((i) => parseInt(kit.color.slice(i, i + 2), 16)),
    );
  }
  expect(builds.size).toBe(2);
  expect([...seen].sort()).toEqual(["Blinkit", "Swiggy", "Zepto", "Zomato"]);
});
it("mixes independent office silhouettes, accessories and dyes without double neckwear", () => {
  const looks = sample.map((seed) => appearance(seed, "office"));
  const combinations = new Set<string>();
  for (const [seed, look] of looks.entries()) {
    const kit = look.accessories!;
    expect(look).toEqual(appearance(seed, "office"));
    expect(kit.badge && kit.tie).toBe(false);
    if (kit.tie) expect(look.profile).toBe("office");
    if (kit.laptop)
      expect(["office", "senior", "casual"]).toContain(look.profile);
    expect(look.height).toBeGreaterThanOrEqual(1.5);
    combinations.add(
      [look.profile, +kit.laptop, +kit.glasses, +kit.badge, +kit.tie].join("-"),
    );
  }
  expect(new Set(looks.map((look) => look.profile)).size).toBe(6);
  expect(new Set(looks.map((look) => look.accessories!.cord)).size).toBe(6);
  expect(combinations.size).toBeGreaterThan(34);
});
it("keeps borrowed cuts free of unrelated employers and staff IDs", () => {
  for (const kind of [
    "rain",
    "service",
    "student",
    "casual",
    "child",
    "shopper",
    "traditional",
    "senior",
  ]) {
    for (const seed of sample.slice(0, 40)) {
      const look = appearance(seed, kind);
      expect(look.kit).toBeUndefined();
      expect(look.accessories).toBeUndefined();
    }
  }
});

it("settles loose badges when stopped and keeps packs heavier than an office bag", () => {
  for (let i = 0; i < 48; i++) {
    const phase = (i * Math.PI) / 24;
    expect(Math.abs(badgeSway(phase, 0, 0.5))).toBe(0);
    const swing = badgeSway(phase, 1, -0.51);
    expect(Math.abs(swing)).toBeLessThan(0.019);
    expect(badgeSway(phase + 2 * Math.PI, 1, -0.51)).toBeCloseTo(swing, 9);
    const office = appearance(i, "office");
    expect(appearance(i, "delivery").load).toBeGreaterThan(office.load);
    if (office.accessories?.laptop) expect(office.load).toBeGreaterThan(0);
  }
});
