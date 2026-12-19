import { roadUserHeight } from "./render";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import {
  quadrupedPose,
  animalPhase,
  anatomy,
  pawCycle,
} from "./quadruped-gait";
import { animalScale, species, type Species } from "./animals";
import { animalKey, paintAnimal } from "./animal-sprite";
import { width, height } from "./sprite-painter";
import { network } from "./network";
import { simulation } from "./simulation";
import { supports } from "./support";

const kinds = ["cat", "dog", "goat", "cow"] as const;
function released(kind: Species) {
  const file = readFileSync("public/atlas/" + species[kind].asset + ".glb");
  const data: { nodes: { name: string; translation: number[] }[] } = JSON.parse(
    file.toString("utf8", 20, 20 + file.readUInt32LE(12)),
  );
  return (name: string) => {
    const node = data.nodes.find((n) => n.name === name);
    if (!node) throw Error("Missing " + name);
    const [x, y, z] = node.translation;
    return { x, y, z };
  };
}
// Independently compose the actual offsets in each skin from shoulder to sole.
function paw(
  read: ReturnType<typeof released>,
  kind: Species,
  p: ReturnType<typeof quadrupedPose>,
  index: number,
) {
  const leg = p.legs[index],
    front = index < 2;
  const side =
    (index % 2 === 0 ? "left" : "right") + (front ? "Front" : "Rear");
  const chest = front ? p.chest : 0,
    root = read(side + "Upper");
  let forward =
    (front ? read("chest").y + p.chestY : 0) +
    root.y * Math.cos(chest) -
    root.z * Math.sin(chest);
  const z =
    (front ? p.chestZ : 0) +
    root.y * Math.sin(chest) +
    root.z * Math.cos(chest);
  let down = 0,
    pad = species[kind].height + root.z;
  function link(key: string, theta: number) {
    const point = read(side + key);
    forward += point.y * Math.cos(theta) - point.z * Math.sin(theta);
    down -= point.z * Math.cos(theta) + point.y * Math.sin(theta);
    pad += point.z;
  }
  link("Lower", leg.hip);
  link(front ? "Paw" : "Hock", leg.hip + leg.knee);
  if (!front) link("Paw", leg.hip + leg.knee + leg.hock);
  return {
    x: root.x + p.shift - down * Math.sin(leg.roll),
    y: forward,
    z: p.hip + z - down * Math.cos(leg.roll) - pad,
  };
}

it.each(kinds)("holds %s paw or hoof contact through sloped turns", (kind) => {
  const read = released(kind),
    skeleton = anatomy(kind, read);
  const profile = species[kind];
  const rate = kind === "cow" ? 0.35 : kind === "goat" ? 0.88 : 1.5;
  for (const pace of kind === "cow"
    ? [0.93, 1.24]
    : kind === "cat"
      ? [0.79, 1.23]
      : [0.85, 1.8]) {
    for (const turn of [rate, -rate]) {
      for (const scale of [profile.min, 1, profile.max]) {
        const get = supports(4);
        const speed = pace * Math.sqrt(scale);
        const floor = (x: number, y: number) => 0.055 * y + 0.02 * x;
        const strikes: (number[] | undefined)[] = [];
        let slip = 0;
        let worst = 0,
          points = 0;
        for (let i = 0; i < 300; i++) {
          const time = i / 120,
            yaw = time * turn;
          const x = (speed / turn) * (Math.cos(yaw) - 1),
            y = (speed / turn) * Math.sin(yaw);
          const dog = {
            x,
            y,
            z: floor(x, y),
            width: 1,
            scale,
            speed,
            yaw,
            seed: 94,
            travel: time * speed,
            turn,
            floor,
          };
          const feet = get(1, time, dog);
          const pose = quadrupedPose(skeleton, dog, feet, time, false);
          for (let n = 0; n < 4; n++) {
            const f = feet[n],
              pt = paw(read, kind, pose, n);
            if (!f.contact) {
              strikes[n] = undefined;
              continue;
            }
            const [strikeX, strikeY] = (strikes[n] ??= [f.x, f.y]);
            slip = Math.max(slip, Math.hypot(strikeX - f.x, strikeY - f.y));
            points++;
            const dx =
              x + scale * (pt.x * Math.cos(yaw) - pt.y * Math.sin(yaw)) - f.x;
            const dy =
              y + scale * (pt.x * Math.sin(yaw) + pt.y * Math.cos(yaw)) - f.y;
            const dz = dog.z + pt.z * scale - floor(f.x, f.y);
            worst = Math.max(worst, Math.hypot(dx, dy, dz));
          }
        }
        expect(points).toBeGreaterThan(500);
        expect(worst).toBeLessThan(0.00001);
        expect(slip).toBeLessThan(0.003);
      }
    }
  }
});

it("uses a four-beat walk, diagonal trot and size-relative cadence", () => {
  const walk = pawCycle("dog", 0.6, true, -1, 0, 1);
  expect(walk.forward).not.toBeCloseTo(
    pawCycle("dog", 0.6, false, 1, 0, 1).forward,
  );
  for (let i = 0; i < 60; i++) {
    const front = pawCycle("dog", i / 60, true, -1, 1, 1);
    const rear = pawCycle("dog", i / 60, false, 1, 1, 1);
    expect(front.forward).toBeCloseTo(rear.forward, 6);
    expect(front.lift).toBeCloseTo(rear.lift, 6);
  }
  expect(animalPhase("dog", 0.2, 0, 0.64)).toBeGreaterThan(
    animalPhase("dog", 0.2, 0, 1.12),
  );
});

it.each(kinds)(
  "renders bounded %s poses at distance without clipping the silhouette",
  (kind) => {
    const pixels = new Uint8ClampedArray(width * height * 4);
    const dog = {
      id: 1,
      kind,
      seed: 34,
      x: 0,
      y: 0,
      z: 0,
      yaw: 0,
      travel: 0,
      speed: 0,
      pitch: 0,
      turn: 0,
      group: 0,
      braking: false,
    };
    const keys = new Set<string>();
    for (let i = 0; i < 8; i++)
      for (let step = 0; step < 13; step++) {
        const a = {
          ...dog,
          travel: (step * species[kind].stride) / 6,
          speed: step === 12 ? 0 : step >= 6 ? 1.85 : 0.75,
        };
        const key = animalKey(kind, a, 1, (i * Math.PI) / 4);
        keys.add(key);
        pixels.fill(0);
        paintAnimal(key, pixels);
        expect(
          pixels.some(
            (v, i) =>
              v > 0 &&
              (i % (width * 4) < 4 || i % (width * 4) >= width * 4 - 4),
          ),
        ).toBe(false);
        expect(pixels.findIndex((x) => x > 0)).toBeGreaterThan(
          (4 * width * height) / 2,
        );
      }
    expect(keys.size).toBe(kind === "cow" ? 56 : 104);
  },
);

it("replays seeded park dogs on footways within existing density caps", () => {
  const graph = network(
    JSON.parse(readFileSync("public/atlas/life.json", "utf8")),
  );
  const f = {
    x: 43.80298948,
    y: -430.31451628,
    heading: 0,
    height: 1.7,
    walk: true,
    ms: Date.parse("2026-12-18T13:45:00+05:30"),
    profile: "Weekday" as const,
    rain: false,
    density: 100,
    compact: false,
    eco: false,
    replay: 0,
  };
  const run = simulation(graph);
  const sample = (replay: number, eco = false, density = 100) => {
    const active = run.advance({ ...f, eco, density, replay }, 0).actors;
    expect(active.length).toBeLessThanOrEqual(247);
    return active
      .filter((a) => a.kind === "dog")
      .map((a) => {
        expect(a.edge.kind).toBe(1);
        expect(a.group).toBe(0);
        expect(a.length).toBeCloseTo(1.04 * animalScale("dog", a.seed));
        return [a.seed, a.x, a.y];
      });
  };
  const first = sample(0);
  expect(first.length).toBeGreaterThan(0);
  expect(first.length).toBeLessThanOrEqual(4);
  expect(sample(1)).toEqual(first);
  expect(sample(2, true).length).toBeLessThanOrEqual(1);
  expect(sample(3, false, 0)).toEqual([]);
});

it("distinguishes a 5 cm paved shoulder from the raised street bed", () => {
  expect(roadUserHeight(12, false, false, true)).toBeCloseTo(12.05);
  expect(roadUserHeight(12, false, true, true)).toBeCloseTo(12.08);
});

it.each(["dog", "cat"] as const)(
  "keeps %s paws grounded during a sit and rise",
  (kind) => {
    const read = released(kind),
      bind = anatomy(kind, read),
      get = supports(4);
    for (let step = 0; step <= 60; step++) {
      const time = step / 30;
      const actor = {
        x: 0,
        y: 0,
        z: 0,
        yaw: 0,
        width: 1,
        scale: 1,
        seed: 2,
        speed: 0,
        travel: 0,
        turn: 0,
        rest: 1 - Math.abs(time - 1),
        floor: () => 0,
      };
      const pose = quadrupedPose(bind, actor, get(1, time, actor), time, false);
      if (step === 30)
        expect(pose.hip).toBeLessThan(species[kind].height * 0.62);
      for (let i = 0; i < 4; i++) {
        const p = paw(read, kind, pose, i);
        expect(Math.abs(p.z)).toBeLessThan(0.002);
      }
    }
  },
);
