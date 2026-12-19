import { expect, it } from "vitest";
import {
  distantLook,
  pedestrianKey,
  paintPedestrian,
  pedestrianFrames,
} from "./pedestrian-sprites";
import { advanceStride, gait, stepDistance } from "./stride";
import { width, height } from "./sprite-painter";
import type { Actor } from "./types";
import { appearance } from "./people-style";

const walker: Actor = {
  kind: "office",
  seed: 0,
  id: 1,
  group: 0,
  x: 0,
  y: 0,
  z: 0,
  yaw: 0,
  pitch: 0,
  travel: 0,
  speed: 1.3,
  turn: 0,
  braking: false,
};

function render(key: number) {
  const pixels = new Uint8ClampedArray(width * height * 4);
  paintPedestrian(key, pixels);
  return pixels;
}

it("keeps all eight haircut silhouettes distinct in the side-view atlas", () => {
  const heads = new Set<string>();
  const perStyle = pedestrianFrames / 8;
  for (let i = 0; i < 8; i++) {
    const rest = (i + 3 / 8) * perStyle - 1;
    heads.add(
      render(rest)
        .slice(0, 12 * width * 4)
        .join(),
    );
  }
  expect(heads.size).toBe(8);
});

it("keeps a blue shirt out of the face, hair, forearms and legs", () => {
  const a = { ...walker, kind: "runner", speed: 0 };
  const look = distantLook(a);
  const pixels = render(pedestrianKey(a, look, Math.PI));
  // Red, green, blue store independent skin, shirt and trouser weights.
  const area = (channel: number, top: number, bottom: number) => {
    let sum = 0;
    for (let i = width * top; i < width * bottom; i++)
      sum += pixels[4 * i + channel];
    return sum;
  };
  expect(area(1, 0, 13)).toBe(0);
  expect(area(2, 0, 13)).toBe(0);
  expect(area(0, 0, 13)).toBeGreaterThan(2500);
  expect(area(1, 20, 34)).toBeGreaterThan(10000);
  expect(area(0, 29, 41)).toBeGreaterThan(1000);
  expect(area(1, 46, height)).toBe(0);
  expect(area(0, 52, 70)).toBeGreaterThan(10000);
});

it("keeps clothing pigments off the crown and forehead in every pose", () => {
  const contaminated = [];
  for (let i = 0; i < pedestrianFrames; i++) {
    const pixels = render(i);
    for (let k = 0; k < 11 * width; k++)
      if (pixels[4 * k + 1] || pixels[4 * k + 2]) {
        contaminated.push(i);
        break;
      }
  }
  expect(contaminated).toEqual([]);
});

it("leaves the shoe soles independent of the walker's skin and clothing", () => {
  const a = { ...walker, kind: "senior", speed: 0 };
  const pixels = render(pedestrianKey(a, distantLook(a), Math.PI / 2));
  let soles = 0;
  for (let i = width * (height - 2); i < width * height; i++) {
    if (pixels[4 * i + 3] < 190) continue;
    expect(pixels[4 * i] + pixels[4 * i + 1] + pixels[4 * i + 2]).toBe(0);
    soles++;
  }
  expect(soles).toBeGreaterThan(2);
});

it("matches each distant pigment to the same person's detailed wardrobe", () => {
  for (let seed = 0; seed < 96; seed++) {
    const a = { ...walker, kind: "casual", seed };
    const wear = appearance(seed, a.kind);
    const look = distantLook(a);
    for (const key of ["skin", "top", "bottom", "hair"] as const) {
      const rgb = [1, 3, 5].map((i) => parseInt(wear[key].slice(i, i + 2), 16));
      expect(look[key]).toEqual(rgb);
    }
  }
});

it("bounds the atlas independently of seeds, view rotations and completed strides", () => {
  const keys = new Set<number>();
  for (const kind of [
    "casual",
    "office",
    "traditional",
    "student",
    "shopper",
    "runner",
    "senior",
    "delivery",
    "service",
    "child",
    "rain",
  ]) {
    for (let seed = 0; seed < 20; seed++) {
      const a = { ...walker, kind, seed };
      const look = distantLook(a);
      for (let view = -4; view < 4; view++) {
        for (let sample = 0; sample <= 6; sample++) {
          a.speed = sample === 6 ? 0 : 1.3;
          a.travel = (seed * 25 + sample / 6) * look.stride;
          keys.add(pedestrianKey(a, look, (view * Math.PI) / 4));
        }
      }
    }
  }
  expect(keys.size).toBe(448);
  expect(keys.size * width * height * 4).toBeLessThan(7 * 1024 * 1024);
});

it("draws visible walking legs in profile and keeps the shoes grounded at rest", () => {
  const look = distantLook(walker);
  const feet = (speed: number, bearing: number) => {
    const pixels = render(pedestrianKey({ ...walker, speed }, look, bearing));
    const x: number[] = [];
    for (let i = 0; i < width * height; i++) {
      if (i >= (height - 9) * width && pixels[i * 4 + 3] > 96)
        x.push(i % width);
    }
    expect(x.length).toBeGreaterThan(8);
    expect(pixels.slice(-4 * width).some((v) => v > 80)).toBe(true);
    return Math.max(...x) - Math.min(...x);
  };
  const side = feet(1.3, -Math.PI / 2);
  expect(side).toBeGreaterThan(feet(0, -Math.PI / 2) + 10);
  expect(side).toBeGreaterThan(feet(1.3, 0) + 10);
});

it("turns the face away and changes the outfit silhouette in back view", () => {
  function count(kind: string, bearing: number, start: number, end: number) {
    const a = { ...walker, kind };
    const pixels = render(pedestrianKey(a, distantLook(a), bearing));
    let total = 0;
    for (let i = width * start; i < width * end; i++)
      total += pixels[4 * i + (start < 20 ? 0 : 1)];
    return total;
  }
  expect(count("office", Math.PI, 6, 17)).toBeGreaterThan(
    count("office", 0, 6, 17),
  );
  // The green mask carries the jersey dye through to the rear insulated
  // panel. School bags use trouser dye and commuters lack the broad panel.
  const pack = count("delivery", 0, 22, 34);
  expect(pack).toBeGreaterThan(count("office", 0, 22, 34));
  for (const kind of ["student", "service", "rain", "child"]) {
    expect(pack).toBeGreaterThan(count(kind, 0, 22, 34));
  }
});

it("keeps short steps in phase as a walker enters and leaves the detailed crowd", () => {
  const p = { ...walker, speed: 0.3, last: 0, distance: 0 };
  const look = distantLook(p);
  for (let i = 1; i <= 90; i++) {
    const metres = (0.3 * i) / 30;
    advanceStride(p, i / 30, 0.3, metres);
    const key = pedestrianKey(p, look, 0);
    const phase = key % 7;
    const full = gait(p, look.height);
    const exact = stepDistance(metres, 0.3) / look.stride;
    expect(full.wave).toBeCloseTo(Math.cos(2 * Math.PI * exact), 6);
    expect(phase).toBe(Math.round(exact * 6) % 6);
  }
  advanceStride(p, 0, 0, 0);
  expect(p.travel).toBe(0);
  expect(p.speed).toBe(0);
});
