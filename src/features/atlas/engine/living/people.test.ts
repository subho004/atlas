import { it, expect } from "vitest";
import { appearance } from "./people-style";
import { hairSway } from "./poses";
import { priority, roadUserHeight } from "./render";
import { gait, blendSpeed, stepDistance } from "./stride";
import type { Actor } from "./types";
const person: Actor = {
  x: 0,
  y: 0,
  z: 0,
  seed: 0,
  group: 0,
  kind: "office",
  yaw: 0,
  pitch: 0,
  travel: 0,
  speed: 1.4,
  id: 0,
  turn: 0,
  braking: false,
};
it("matches the distant colour contract across ages and outfits", () => {
  for (const kind of [
    "casual",
    "office",
    "traditional",
    "student",
    "child",
    "runner",
    "delivery",
    "service",
    "shopper",
    "senior",
    "rain",
  ]) {
    const actor = appearance(22, kind);
    expect(appearance(22, kind)).toEqual(actor);
    expect(appearance(23, kind)).not.toEqual(actor);
    for (const colour of [actor.top, actor.bottom, actor.skin])
      expect(colour).toMatch(/^#[A-F0-9]{6}$/);
    expect(actor.height < 1.4).toBe(kind === "child");
  }
});
it("varies cuts and fabric within each wardrobe while keeping uniforms plausible", () => {
  for (const kind of [
    "traditional",
    "shopper",
    "office",
    "student",
    "runner",
    "delivery",
    "senior",
    "casual",
  ]) {
    const samples = Array.from({ length: 80 }, (_, seed) =>
      appearance(seed, kind),
    );
    expect(
      new Set(samples.map((look) => look.hair)).size,
    ).toBeGreaterThanOrEqual(3);
    expect(new Set(samples.map((look) => look.sweep)).size).toBeGreaterThan(60);
    const patterns = new Set(samples.map((look) => look.fabric[0]));
    expect(patterns.size).toBeGreaterThanOrEqual(2);
    if (kind === "traditional" || kind === "shopper") {
      expect(patterns.has(3) && patterns.has(5)).toBe(true);
    }
    if (kind === "delivery" || kind === "runner") {
      expect([...patterns].every((pattern) => pattern < 2)).toBe(true);
    }
    for (const {
      fabric: [, frequency, contrast],
      sweep,
    } of samples) {
      expect(Math.abs(sweep)).toBeLessThanOrEqual(1);
      expect(frequency).toBeGreaterThanOrEqual(9);
      expect(frequency).toBeLessThanOrEqual(34);
      expect(contrast).toBeGreaterThan(0);
      expect(contrast).toBeLessThan(0.65);
    }
  }
});
it("lets tied hair trail turns without swinging at rest or snapping at the cycle boundary", () => {
  for (let i = 0; i < 64; i++) {
    const phase = (i * Math.PI) / 32;
    expect(Math.abs(hairSway(phase, 0, 0, 0.51))).toBe(0);
    const left = hairSway(phase, 1, 1, -0.51);
    const right = hairSway(phase, 1, 1, 0.51);
    expect(left).toBeGreaterThan(right);
    expect(Math.max(Math.abs(left), Math.abs(right))).toBeLessThan(0.022);
    expect(hairSway(phase + 2 * Math.PI, 1, 1, -0.51)).toBeCloseTo(left, 10);
  }
});
it("keeps the planted foot stationary in world space across sizes", () => {
  for (const height of [1.2, 1.65, 1.83]) {
    const at = (travel: number) =>
      (gait({ ...person, travel }, height).leg(1).forward * height) / 1.755 +
      travel;
    expect(at(0.21)).toBeCloseTo(at(0.08));
  }
});
it("rolls from heel strike through a planted sole to toe-off and relaxes at rest", () => {
  const idle = gait({ ...person, speed: 0 }, 1.7);
  expect(idle.leg(-1).hip).toBeCloseTo(idle.leg(1).hip);
  const pitch = (t: number, speed = 1.4) => {
    const { hip, knee, ankle } = gait(
      { ...person, travel: t * 0.656, speed },
      1.755,
    ).leg(1);
    return hip + knee + ankle;
  };
  expect(pitch(0)).toBeGreaterThan(0.08);
  expect(pitch(0.4)).toBeCloseTo(0);
  expect(pitch(1)).toBeLessThan(-0.18);
  expect(pitch(1.2, 0)).toBeCloseTo(0);
});

it("keeps the feet above the ground and the gait continuous across cycles", () => {
  for (const [kind, speed] of [
    ["office", 1.4],
    ["senior", 0.91],
    ["runner", 3.1],
  ] as const) {
    let previous;
    for (let i = 0; i < 480; i++) {
      const pose = gait(
        { ...person, kind, speed, seed: 751, travel: i * 0.005 },
        1.655,
      );
      const { hip, knee, ankle } = pose.leg(-1);
      const pitch = hip + knee + ankle;
      const sole =
        pose.hip -
        0.43 * Math.cos(hip) -
        0.415 * Math.cos(hip + knee) -
        0.096 * Math.cos(pitch);
      expect(
        sole + Math.min(-0.08 * Math.sin(pitch), 0.18 * Math.sin(pitch)),
      ).toBeGreaterThan(-0.002);
      if (previous !== undefined)
        expect(Math.abs(previous - knee)).toBeLessThan(0.12);
      previous = knee;
    }
  }
});

it("eases stops at the same rate regardless of render frequency and resets on replay", () => {
  expect(blendSpeed(1.3, 0, 0.033)).toBeGreaterThan(0);
  expect(blendSpeed(blendSpeed(1.3, 0, 0.015), 0, 0.018)).toBeCloseTo(
    blendSpeed(1.3, 0, 0.033),
  );
  expect(blendSpeed(1.3, 0, -1)).toBe(0);
});

it("keeps a runner's support foot in reach while braking to a walk", () => {
  const seed = 46;
  const reach = 0.451 * (1 + 0.043 * Math.sin(seed * 0.034));
  for (const speed of [1.4, 1.88, 2.3, 2.7, 3.1]) {
    for (let i = 0; i <= 64; i++) {
      const travel = (1 + i / 200 - seed / 256) * reach * 4;
      const pose = gait(
        { ...person, seed, travel, speed, kind: "runner" },
        1.755,
      );
      const { hip, knee, ankle } = pose.leg(1);
      const pitch = hip + knee + ankle;
      const foot =
        pose.hip - 0.43 * Math.cos(hip) - 0.415 * Math.cos(hip + knee);
      expect(
        foot -
          0.096 * Math.cos(pitch) +
          Math.min(-0.08 * Math.sin(pitch), 0.187 * Math.sin(pitch)),
      ).toBeCloseTo(0, 4);
    }
  }
});

it("shortens travel per stride at walking speeds without dragging the planted foot", () => {
  const slow = { ...person, speed: 0.3 };
  const foot = (distance: number) =>
    distance +
    gait(slow, 1.755, slow.speed, stepDistance(distance, slow.speed)).leg(1)
      .forward;
  expect(foot(0.125)).toBeCloseTo(foot(0.057), 4);
});

it("gives walkers in the lens priority over nearer actors behind the camera", () => {
  const edge = Math.cos(Math.PI / 6);
  expect(priority(9, 8, edge)).toBeLessThan(priority(2, -2, edge));
  expect(priority(2, 1.9, edge)).toBeLessThan(priority(8, 7.5, edge));
  expect(priority(2, -2, -1)).toBeLessThan(priority(5, 5, -1));
});

it("aligns tyres and crossing soles to the 8 cm asphalt layer on elevated streets", () => {
  for (const terrain of [-8.09, 0, 11.53]) {
    expect(roadUserHeight(terrain, true, false)).toBeCloseTo(terrain + 0.08, 5);
    expect(roadUserHeight(terrain, false, true)).toBeCloseTo(terrain + 0.08, 5);
  }
});
