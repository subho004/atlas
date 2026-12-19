import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { availablePerch, habitats, shortlist } from "./birds-sites";
import { bird, moveBird, sampleBird } from "./birds-flight";
import { pose, stepLeg } from "./birds-pose";
import { distance } from "./network";

const map = habitats([[10, 0, 0, 0.02, 0, 5, 0.929]], () => 8);
const point = {
  x: 0,
  y: 0,
  height: 1.7,
  eco: false,
  compact: false,
  density: 100,
};
const site = shortlist(map, point, 1)[0];
const listener = { ...point, x: 20 };

it("binds the release to real perches, with distance, density, light and device budgets", () => {
  const raw: unknown = JSON.parse(
    readFileSync("public/atlas/bird-sites.json", "utf8"),
  );
  const sites = habitats(raw, () => 0);
  const anchor = { ...point, x: -727.885, y: -412.578 };
  const local = shortlist(sites, anchor, 1);
  expect(local[0].id).toBe(4923);
  expect(local[0].roost.z).toBeCloseTo(0.93);
  expect(local.length).toBeLessThanOrEqual(6);
  expect(
    shortlist(sites, { ...anchor, eco: true }, 1).length,
  ).toBeLessThanOrEqual(2);
  expect(shortlist(sites, { ...anchor, density: 0 }, 1)).toEqual([]);
  expect(shortlist(sites, { ...anchor, height: 95 }, 1)).toEqual([]);
  expect(shortlist(sites, anchor, 0)).toEqual([]);
  expect(shortlist(sites, { ...point, x: 2100 }, 1)).toEqual([]);
  expect(() => habitats([[1, 0, 0, 0, 40, 0, 0.9]], () => 0)).toThrow();
});

it("lifts off for nearby actors, flares, and places feet on the actual height of the perch", () => {
  const b = bird(site, 0, false);
  const actor = { x: 1, y: 0, speed: 1, yaw: 0, motor: false };
  const heights = [];
  for (let tick = 0; tick < 101; tick++) {
    moveBird(b, tick / 20, listener, [actor], false);
    const s = sampleBird(b, tick / 20);
    heights.push(s.z);
    expect(Math.abs(s.x)).toBeLessThan(0.42);
  }
  expect(Math.max(...heights)).toBeGreaterThan(10.35);
  expect(b.perched).toBe(true);
  expect(sampleBird(b, 5)).toMatchObject(site.roost);
});

it("reacts to the player, refuses an occupied destination and diverts before touchdown", () => {
  const b = bird(site, 0, false);
  const blocker = { x: 0, y: 5, speed: 0, yaw: 0, motor: false };
  moveBird(b, 0.1, point, [blocker], false);
  expect(b.flight).toBeUndefined();
  moveBird(b, 0.2, point, [], false);
  expect(b.flight).toBeDefined();
  moveBird(b, 0.9, listener, [blocker], false);
  moveBird(b, 4, listener, [blocker], false);
  expect(b.perched).toBe(false);
  expect(b.flight).toBeUndefined();
  expect(distance(sampleBird(b, 4), site.feed)).toBeLessThan(0.4);
});

it("shelters in rain and preserves deterministic fixed-tick disturbance and return", () => {
  const rain = bird(site, 0, true);
  moveBird(rain, 40, listener, [], true);
  expect(sampleBird(rain, 40)).toMatchObject(site.roost);
  function sequence(hz: number) {
    const b = bird(site, 0, false);
    const out = [];
    for (let i = 0; i <= hz * 36; i++) {
      const t = i / hz;
      moveBird(b, t, t < 4 ? point : listener, [], false);
      if (i % hz === 0) out.push(sampleBird(b, t));
    }
    return out;
  }
  const expected = sequence(20);
  expect(sequence(60)).toEqual(expected);
  expect(expected[3].z).toBe(site.roost.z);
  expect(expected.slice(10).some((s) => s.z === site.feed.z)).toBe(true);
});

it("wings lead the wrist during powered flight and tuck at rest", () => {
  const b = bird(site, 0, false);
  const resting = pose(b, sampleBird(b, 0), 0);
  expect(resting.open).toBe(0);
  moveBird(b, 0.2, point, [], false);
  const wings = Array.from({ length: 15 }, (_, i) => {
    const t = 0.4 + i / 60;
    return pose(b, sampleBird(b, t), t);
  });
  expect(wings.every((w) => w.open > 0.95)).toBe(true);
  expect(wings.some((w) => Math.abs(w.wrist) > 0.18)).toBe(true);
  expect(Math.max(...wings.map((w) => w.stroke))).toBeGreaterThan(0.68);
  expect(Math.min(...wings.map((w) => w.stroke))).toBeLessThan(-0.46);
});

it("keeps stance toes on their patch while the body advances and lowers to peck", () => {
  // Independently compose the released GLB's upper, ankle and foot offsets.
  const raw = readFileSync("public/atlas/bird-pigeon.glb");
  const model: { nodes: { name: string; translation?: number[] }[] } =
    JSON.parse(raw.toString("utf8", 20, 20 + raw.readUInt32LE(12)));
  function foot(t: number, pitch: number) {
    let y = 0.138 * t,
      z = 0,
      theta = 0;
    const a = stepLeg(pitch, 2 * Math.PI * t, 0);
    const rotations = [pitch, a.upper, a.lower, a.toe];
    const names = ["body", "leftShank", "leftAnkle", "leftFoot"];
    for (const [i, name] of names.entries()) {
      const point = model.nodes.find((q) => q.name === name)?.translation;
      if (!point) throw Error(name);
      y += point[1] * Math.cos(theta) - point[2] * Math.sin(theta);
      z += point[2] * Math.cos(theta) + point[1] * Math.sin(theta);
      theta += rotations[i];
    }
    return { y, z, theta };
  }
  for (const pitch of [0, -0.49, 0.026]) {
    for (let t = 0; t <= 0.5; t += 0.05) {
      const p = foot(t, pitch);
      expect(p.y).toBeCloseTo(0.0395, 4);
      expect(p.z).toBeCloseTo(0.005, 4);
      expect(p.theta).toBeCloseTo(0, 4);
    }
  }
  expect(foot(0.75, 0).z).toBeGreaterThan(0.019);
});

it("keeps flying while both landing zones are occupied, without gaining unlimited altitude", () => {
  const b = bird(site, 0, false);
  const actor = { x: 0, y: 5, yaw: 0, speed: 0, motor: false };
  moveBird(b, 0.35, point, [], false);
  for (let i = 8; i <= 200; i++) {
    const t = i / 20;
    moveBird(b, t, point, [actor], false);
    expect(b.flight).toBeDefined();
    const pos = sampleBird(b, t);
    expect(pose(b, pos, t).open).toBeGreaterThan(0.9);
    expect(pos.z).toBeLessThan(site.roost.z + 4);
  }
  moveBird(b, 14, listener, [], false);
  expect(b.flight).toBeUndefined();
});

it.each([true, false])(
  "turns the bill to the ground and recovers, crow = %s",
  (crow) => {
    const b = bird({ ...site, crow }, 0, false);
    let closest = Infinity;
    let highest = 0;
    for (let i = 0; i < 600; i++) {
      const t = i / 60,
        s = sampleBird(b, t),
        a = pose(b, s, t);
      const neck = a.pitch + a.neck,
        head = neck + a.head;
      const bill =
        0.101 +
        0.044 * Math.sin(a.pitch) +
        0.02 * Math.cos(a.pitch) +
        0.031 * Math.sin(neck) +
        0.051 * Math.cos(neck) +
        (crow ? 0.0679 : 0.056) * Math.sin(head) -
        0.004 * Math.cos(head);
      closest = Math.min(closest, bill);
      highest = Math.max(highest, bill);
    }
    expect(closest).toBeGreaterThan(-0.003);
    expect(closest).toBeLessThan(0.018);
    expect(highest).toBeGreaterThan(0.16);
  },
);

it("keeps a bench roost empty when a person is sitting there", () => {
  const bench = { x: site.roost.x, y: site.roost.y - 0.3, seated: true };
  expect(availablePerch(site, [bench])).toBe(false);
  expect(availablePerch(site, [{ ...bench, seated: false }])).toBe(true);
});
