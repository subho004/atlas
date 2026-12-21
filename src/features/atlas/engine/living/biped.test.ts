import { createWalker } from "../navigation/walker";
import { createFootwork } from "../navigation/footwork";
import { it, expect } from "vitest";
import { biped, armSwing, soleHeight, type Action } from "./biped";
import { supports } from "./support";
import { strideGain, gait } from "./stride";

const base = {
  id: 1,
  seed: 0,
  kind: "office",
  x: 0,
  y: 0,
  z: 0,
  yaw: 0,
  turn: 0,
  speed: 1.3,
  scale: 1,
  width: 1,
  travel: 0,
};
const hike = {
  low: 0,
  wet: 0,
  jump: 0,
  pitch: 0,
  right: 0,
  forward: 1,
  reverse: false,
};

function ankle(pose: ReturnType<typeof biped>, side: number, hipX: number) {
  const leg = side > 0 ? pose.right : pose.left;
  const d = 0.43 * Math.cos(leg.hip) + 0.415 * Math.cos(leg.hip + leg.knee);
  return {
    x:
      pose.shift +
      hipX * side * Math.cos(pose.roll) * Math.cos(pose.yaw) -
      d * Math.sin(leg.roll),
    y:
      hipX * side * Math.cos(pose.roll) * Math.sin(pose.yaw) +
      0.43 * Math.sin(leg.hip) +
      0.415 * Math.sin(leg.hip + leg.knee),
    z: pose.hip - hipX * side * Math.sin(pose.roll) - d * Math.cos(leg.roll),
  };
}
it("keeps a curved backward step continuous at the same contact boundaries as forward travel", () => {
  for (const direction of [1, -1]) {
    const anchors = supports(2);
    let last,
      previous = false,
      peak = 0,
      seen = 0;
    for (let i = 0; i < 600; i++) {
      const time = i / 240,
        yaw = 1.5 * time;
      const x = (direction * 1.3 * (Math.cos(yaw) - 1)) / 1.5,
        y = (direction * 1.3 * Math.sin(yaw)) / 1.5;
      const player = {
        ...base,
        x,
        y,
        yaw,
        travel: direction * 1.3 * time,
        kind: "hiker",
      };
      const feet = anchors(1, time, player);
      const pose = biped(player, feet, time, false, {
        ...hike,
        reverse: direction < 0,
      });
      const p = ankle(pose, 1, 0.093);
      const world = [
        x + p.x * Math.cos(yaw) - p.y * Math.sin(yaw),
        y + p.y * Math.cos(yaw) + p.x * Math.sin(yaw),
      ];
      if (last && previous !== feet[1].contact) {
        peak = Math.max(
          peak,
          Math.hypot(world[0] - last[0], world[1] - last[1]),
        );
        seen++;
      }
      last = world;
      previous = feet[1].contact;
    }
    expect(seen).toBeGreaterThan(3);
    expect(peak).toBeLessThan(0.008);
  }
});

it("uses the same contact mechanics for children, adult runners and hiker boots", () => {
  for (const [kind, speed, scale, articulatedShoe] of [
    ["child", 1.15, 0.65],
    ["senior", 0.88, 0.89],
    ["runner", 3.1, 1.05],
    ["hiker", 5.5, 1],
    ["hiker", 5.5, 1, true],
  ] as const) {
    const get = supports(2);
    const player = kind === "hiker";
    const boot = player && !articulatedShoe;
    for (let n = 0; n < 160; n++) {
      const t = n / 80;
      const a = {
        ...base,
        kind,
        speed,
        scale,
        travel: (t * speed) / (player ? strideGain(speed) : 1),
        y: t * speed,
      };
      const step = gait(a, scale * 1.755);
      const anchors = get(1, t, a);
      const pose = biped(
        a,
        anchors,
        t,
        false,
        player ? { ...hike, articulatedShoe } : undefined,
      );
      for (const side of [-1, 1]) {
        const world = ankle(pose, side, boot ? 0.093 : 0.091);
        const pitch = (side > 0 ? pose.right : pose.left).pitch;
        const lift = (side > 0 ? step.right : step.left).lift;
        expect(world.z - soleHeight(pitch, boot)).toBeCloseTo(lift, 6);
        const foot = anchors[side > 0 ? 1 : 0];
        if (foot.contact) {
          const [heel, toe] = boot
            ? [
                [-0.077, -0.09324],
                [0.199, -0.09324],
              ]
            : [
                [-0.071, -0.096],
                [0.128, -0.08],
              ];
          const [y, z] = pitch >= 0 ? heel : toe;
          const rolled = world.y + y * Math.cos(pitch) - z * Math.sin(pitch);
          expect(a.y + scale * rolled).toBeCloseTo(foot.y + scale * y, 6);
        }
      }
    }
  }
});

it("separates shoulder swing, elbow lag, grip and idle gestures without moving a stationary foot", () => {
  const get = supports(2);
  const samples = Array.from({ length: 80 }, (_, i) => {
    const a = { ...base, travel: (1.312 * i) / 80 };
    return armSwing(
      biped(a, get(1, i / 80, a), i / 80, false),
      1,
      0,
      false,
      false,
    );
  });
  const peak = (key: keyof (typeof samples)[number]) =>
    samples.findIndex(
      (p) => p[key] === Math.max(...samples.map((v) => v[key])),
    );
  expect(peak("elbow")).toBeGreaterThan(peak("shoulder"));
  expect(peak("wrist")).toBeGreaterThan(peak("elbow"));
  const idle = { ...base, speed: 0 };
  const pose = biped(idle, get(2, 0, idle), 1, true);
  expect(pose.breath).toBe(0);
  expect(armSwing(pose, 1, 1, true, false).elbow).toBeGreaterThan(0.6);
  expect(armSwing(pose, 1, 1, false, false).curl).not.toBe(
    armSwing(pose, 1, 18, false, false).curl,
  );
});
it("keeps the player grounded in a crouch and tucks feet in a jump or swim", () => {
  const get = supports(2);
  function height(action: Action) {
    const pose = biped(
      { ...base, speed: 0 },
      get(1, 0, base),
      0,
      false,
      action,
    );
    return ankle(pose, 1, 0.093).z;
  }
  expect(height({ ...hike, low: 1 })).toBeCloseTo(0.096, 6);
  expect(height({ ...hike, wet: 1 })).toBeGreaterThan(0.2);
  expect(height({ ...hike, jump: 1 })).toBeGreaterThan(0.18);
});

it.each(["sideways", "diagonal"])(
  "keeps boot motion continuous through a %s reversal",
  (path) => {
    for (const hz of [60, 240]) {
      const terrain = () => 0;
      const walker = createWalker(terrain, () => ({
        level: -Infinity,
        depth: 0,
      }));
      const footwork = createFootwork(terrain);
      const contacts = supports(2);
      const body = { x: 0, y: 0, heading: 0, pitch: 0 };
      let previous: number[][] = [],
        peak = 0,
        peakTurn = 0,
        lastYaw = 0;
      for (let i = 0; i < 3.5 * hz; i++) {
        const t = i / hz;
        const [right, forward] =
          path === "diagonal"
            ? [-1, t < 1 ? 1 : -1]
            : [t >= 1 && t < 2.5 ? 1 : 0, t < 1 ? -1 : t >= 2.5 ? 1 : 0];
        walker.step(1 / hz, body, right, forward, false, 2.2, (dx, dy) => {
          body.x += dx;
          body.y += dy;
        });
        const { human, action } = footwork(
          { ...body, ...walker.state(0) },
          t * 1000,
        );
        const pose = biped(human, contacts(1, t, human), t, false, action);
        const c = Math.cos(human.yaw),
          s = Math.sin(human.yaw);
        const current = [-1, 1].map((side) => {
          const { x, y, z } = ankle(pose, side, 0.093);
          return [body.x + c * x - s * y, body.y + s * x + c * y, z];
        });
        for (const [j, point] of previous.entries())
          peak = Math.max(
            peak,
            hz * Math.hypot(...point.map((v, k) => v - current[j][k])),
          );
        peakTurn = Math.max(peakTurn, hz * Math.abs(human.yaw - lastYaw));
        previous = current;
        lastYaw = human.yaw;
      }
      expect(peakTurn).toBeLessThan(5.31);
      expect(peak).toBeLessThan(12);
    }
  },
);

// Reconstruct the floor point under the ankle, removing heel/toe roll from
// the measured position. A change of roll pivot alone isn't a sliding boot.
function bootTrace(
  hz: number,
  speed: number,
  turn: number,
  terrain: (x: number, y: number) => number,
  stop = 2,
) {
  const walker = createWalker(terrain, () => ({ level: -Infinity, depth: 0 }));
  const footwork = createFootwork(terrain);
  const contacts = supports(2);
  const body = { x: 0, y: 0, heading: 0, pitch: 0 };
  const planted: ({ x: number; y: number } | undefined)[] = [];
  let slip = 0,
    penetration = 0,
    samples = 0;
  for (let i = 0; i < (stop + 0.8) * hz; i++) {
    const t = i / hz;
    const yaw = turn * Math.min(t, stop);
    body.heading = (-yaw * 180) / Math.PI;
    walker.step(1 / hz, body, 0, t < stop ? 1 : 0, false, speed, (_, dy) => {
      body.x -= dy * Math.sin(yaw);
      body.y += dy * Math.cos(yaw);
    });
    const { human, action } = footwork(
      { ...body, ...walker.state(0) },
      t * 1000,
    );
    const feet = contacts(1, t, human);
    const pose = biped(human, feet, t, false, action);
    const c = Math.cos(human.yaw),
      s = Math.sin(human.yaw);
    for (const j of [0, 1]) {
      const p = ankle(pose, j ? 1 : -1, 0.093);
      const pitch = (j ? pose.right : pose.left).pitch;
      const pivot = pitch >= 0 ? -0.077 : 0.199;
      const local =
        p.y - pivot * (1 - Math.cos(pitch)) + 0.09324 * Math.sin(pitch);
      const x = body.x + c * p.x - s * local;
      const y = body.y + s * p.x + c * local;
      const clearance =
        human.z - 0.077 + p.z - soleHeight(pitch, true) - terrain(x, y);
      penetration = Math.max(penetration, -clearance);
      if (clearance > 0.002) {
        planted[j] = undefined;
        continue;
      }
      samples++;
      const anchor = (planted[j] ??= { x, y });
      slip = Math.max(slip, Math.hypot(x - anchor.x, y - anchor.y));
    }
  }
  return { slip, samples, penetration };
}

it.each([30, 60])(
  "plants boots through player starts, bends and stops at %i Hz",
  (hz) => {
    for (const speed of [1.4, 2.2, 5.5]) {
      for (const turn of [0, 1, 2]) {
        for (const stop of [1.41, 1.58, 2]) {
          const { slip, samples } = bootTrace(hz, speed, turn, () => 0, stop);
          expect(samples).toBeGreaterThan(hz);
          expect(
            slip,
            "speed " + speed + " turn " + turn + " stop " + stop,
          ).toBeLessThan(0.05);
        }
      }
    }
  },
);

it.each([30, 60])("clears a sampled 15 cm step at %i Hz", (hz) => {
  const { penetration } = bootTrace(hz, 2.2, 0, (_, y) =>
    y >= 0.65 ? 0.15 : 0,
  );
  expect(penetration).toBeLessThan(0.001);
});
