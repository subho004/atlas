import { readFileSync, readdirSync } from "node:fs";
import { expect, it } from "vitest";
import { axles, passengerCars } from "./fleet-style";
import { chassis, type ChassisPose } from "./chassis";
import type { Actor } from "./types";

const origin: Actor = {
  id: 12,
  kind: "taxi",
  seed: 6,
  group: 0,
  x: 0,
  y: 0,
  z: 0,
  yaw: 0,
  speed: 0,
  pitch: 0,
  turn: 0,
  travel: 0,
  braking: false,
};
const level = () => 0.08;
const kinds = readdirSync("public/atlas")
  .filter((p) => p.startsWith("fleet-") && p.endsWith(".glb"))
  .map((p) => p.slice(6, -4));
function drive(
  kind: string,
  speed: number,
  curvature: number,
  rig = chassis(),
) {
  const a = { ...origin, kind, speed };
  let pose = rig(a, 0, level);
  for (let i = 1; i <= 36; i++) {
    a.travel += speed / 60;
    a.yaw = curvature * a.travel;
    pose = rig(a, i / 60, level);
  }
  return pose;
}

it("puts the inner front wheel at greater lock, with shorter inside travel", () => {
  const p = drive("taxi", 4, 0.14);
  expect(p.steer[0]).toBeGreaterThan(p.steer[1]);
  expect(p.steer[1]).toBeGreaterThan(0);
  expect(p.steer.slice(2)).toEqual([0, 0]);
  const base = p.front - p.rear;
  expect(base / Math.tan(p.steer[1]) - base / Math.tan(p.steer[0])).toBeCloseTo(
    p.track * 2,
    6,
  );
  expect(p.spin[2]).toBeGreaterThan(p.spin[3]);
  expect(p.spin[0]).toBeLessThan(p.spin[2]);
  expect(p.spin.every((x) => x < 0)).toBe(true);
  expect(p.sway).toBeGreaterThan(0);
  const right = drive("taxi", 4, -0.14);
  expect(right.sway).toBeCloseTo(-p.sway, 6);
  expect(right.spin[2]).toBeCloseTo(p.spin[3], 6);
  expect(right.steer[1]).toBeCloseTo(-p.steer[0], 6);
});
it("leans a two-wheeler into its actual curve and brings it upright at a stop", () => {
  const rig = chassis(),
    p = drive("bike", 5, 0.15, rig);
  expect(p.bank).toBeLessThan(-0.25);
  expect(p.bank).toBeGreaterThan(-0.5);
  expect(p.sway).toBe(0);
  expect(p.steer[0]).toEqual(p.steer[1]);
  expect(drive("bike", 5, -0.15).bank).toBeCloseTo(-p.bank, 6);
  const before = [...p.spin];
  for (let i = 1; i <= 80; i++)
    rig(
      { ...origin, kind: "bike", travel: 3.001, yaw: 0.45 },
      0.6 + i / 60,
      level,
    );
  expect(p.bank).toBeCloseTo(0, 4);
  for (let i = 0; i < 4; i++) expect(p.spin[i]).toBeCloseTo(before[i], 2);
});
it("keeps all wheels on a slope with a twisted diagonal and rotated heading", () => {
  for (const kind of [...kinds, "auto"]) {
    const a = { ...origin, kind, x: 13, y: 4, yaw: 0.73, travel: 1.7 };
    const floor = (x: number, y: number) =>
      0.08 + 0.06 * x - 0.04 * y + 0.009 * (x - a.x) * (y - a.y);
    const p = chassis()(a, 0, floor);
    expect(p.pitch).toBeLessThan(0);
    if (p.track) expect(p.bank).toBeLessThan(0);
    for (let i = 0; i < 4; i++) {
      const x = (i < 2 && p.singleFront ? 0 : p.track) * (i % 2 ? 1 : -1),
        y = i < 2 ? p.front : p.rear;
      const [u, v, z] = rotate(p, x, y, p.lift[i]);
      const foot = floor(
        a.x + u * Math.cos(a.yaw) - v * Math.sin(a.yaw),
        a.y + u * Math.sin(a.yaw) + v * Math.cos(a.yaw),
      );
      expect(p.z + z, kind).toBeCloseTo(foot, 5);
    }
  }
});
function rotate(p: ChassisPose, x: number, y: number, z: number) {
  const a = Math.cos(p.bank) * x + Math.sin(p.bank) * z;
  const b = -Math.sin(p.bank) * x + Math.cos(p.bank) * z;
  return [
    a,
    Math.cos(p.pitch) * y - Math.sin(p.pitch) * b,
    Math.sin(p.pitch) * y + Math.cos(p.pitch) * b,
  ];
}
it("decouples a damped body from wheel contact during braking and a road step", () => {
  const rig = chassis(),
    a = { ...origin, speed: 6 };
  const p = rig(a, 0, level);
  for (let i = 1; i <= 20; i++) {
    a.travel += 0.05 * a.speed;
    a.speed -= 0.23;
    rig(a, i * 0.05, level);
  }
  expect(p.dive).toBeLessThan(-0.004);
  for (let i = 1; i <= 60; i++) rig(a, 1 + i / 60, level);
  const raised = () => 0.12;
  rig(a, 2.03, raised);
  expect(p.heave).toBeLessThan(-0.01);
  expect(p.heave).toBeGreaterThanOrEqual(-0.012);
  expect(p.z).toBeCloseTo(0.12, 6);
  for (let i = 2; i <= 60; i++) rig(a, 2 + i * 0.03, raised);
  expect(p.heave).toBeCloseTo(0, 5);
  expect(p.dive).toBeCloseTo(0, 5);
});
it("resets pooled identities, replay time and discontinuous travel without steering at a future bend", () => {
  const rig = chassis();
  drive("taxi", 3, 0.3, rig);
  const a = { ...origin, id: 99, speed: 5, turn: 1, travel: 4 };
  const initial = chassis()(a, 0, level);
  expect(rig(a, 0.65, level)).toEqual(initial);
  expect(initial.steer[1]).toBe(0);
  expect(initial.spin[0]).toBeCloseTo(-4 / initial.radius, 6);
  expect(
    rig({ ...a, yaw: 0.1, travel: 4.3 }, 0.7, level).steer[0],
  ).toBeGreaterThan(0);
  expect(rig(a, 0, level)).toEqual(initial);
  rig({ ...a, yaw: -0.1, travel: 4.3 }, 0.05, level);
  expect(rig(a, 0.1, level)).toEqual(initial);
});

it("matches the released rickshaw nodes and all fleet wheel pivots", () => {
  const f = readFileSync("public/atlas/rickshaw.glb");
  const meta = JSON.parse(f.toString("utf8", 20, 20 + f.readUInt32LE(12)));
  const auto = axles("auto");
  expect(auto).toEqual(axles("eauto"));
  expect(
    meta.nodes.slice(1).map((n: { translation: number[] }) => n.translation),
  ).toEqual([
    [0, auto.front, auto.radius],
    [-auto.track, auto.rear, auto.radius],
    [auto.track, auto.rear, auto.radius],
  ]);
  expect(kinds).toHaveLength(37);
  for (const kind of kinds) checkPivots(kind);
});
function checkPivots(kind: string) {
  const b = readFileSync("public/atlas/fleet-" + kind + ".glb"),
    size = b.readUInt32LE(12);
  const data = JSON.parse(b.toString("utf8", 20, 20 + size));
  const offset = (attr: string) => {
    const a = data.accessors[data.meshes[0].primitives[0].attributes[attr]];
    return size + 28 + data.bufferViews[a.bufferView].byteOffset;
  };
  const spec = axles(kind),
    pos = offset("POSITION"),
    uv = offset("TEXCOORD_0");
  const positions = [new Set<number>(), new Set<number>()];
  const leftEdge = [Infinity, Infinity];
  const widths = [Infinity, Infinity],
    ends = [0, 0];
  let error = 0;
  const count =
    data.accessors[data.meshes[0].primitives[0].attributes.POSITION].count;
  for (let i = 0; i < count; i++) {
    const r = b.readFloatLE(uv + 8 * i + 4);
    // UV0.y is zero on the shell and negative on the wiper linkage.
    if (r <= 0) continue;
    const y = b.readFloatLE(uv + 8 * i),
      x = b.readFloatLE(pos + 12 * i);
    error = Math.max(
      error,
      Math.abs(y - (y > 0 ? spec.front : spec.rear)),
      Math.abs(r - spec.radius),
    );
    // The tyre sidewall is centred on the axle. Decorative caps stick out.
    const axle = y > 0 ? 0 : 1;
    if (Math.abs(b.readFloatLE(pos + 12 * i + 8) - r) > 0.83 * r) {
      leftEdge[axle] = Math.min(leftEdge[axle], x);
      if (x > 0) {
        widths[axle] = Math.min(widths[axle], x);
        ends[axle] = Math.max(ends[axle], x);
      }
    }
    positions[axle].add(y);
  }
  expect(error, kind).toBeLessThan(0.000001);
  for (let j = 0; j < 2; j++) {
    expect(positions[j].size, kind).toBe(1);
    const half = j === 0 && spec.singleFront ? 0 : spec.track;
    if (half) expect((widths[j] + ends[j]) * 0.5, kind).toBeCloseTo(half, 5);
    else {
      expect(leftEdge[j], kind).toBeCloseTo(-ends[j], 5);
      if (kind === "sport") expect(ends[j] * 2).toBeCloseTo(0.147, 5);
      else expect(ends[j], kind).toBeLessThan(0.07);
    }
  }
}

it("integrates each wheel's actual arc independently of steering response time", () => {
  const p = drive("taxi", 4, 0.14);
  const distance = 2.4,
    yaw = distance * 0.14;
  const rearArc = Math.sqrt(distance ** 2 - (p.rear * yaw) ** 2);
  for (const side of [-1, 1]) {
    const along = rearArc + side * p.track * yaw;
    const i = side === -1 ? 0 : 1;
    expect(-p.spin[i + 2] * p.radius).toBeCloseTo(along, 7);
    expect(-p.spin[i] * p.radius).toBeCloseTo(
      Math.hypot(along, (p.front - p.rear) * yaw),
      7,
    );
  }
});

it("tracks steering across the yaw wrap and limits the inner wheel at a sharp corner", () => {
  const rig = chassis(),
    a = { ...origin, kind: "suv", yaw: Math.PI - 0.02, speed: 5 };
  rig(a, 0, level);
  for (let i = 1; i <= 20; i++) {
    a.travel = i * 0.05;
    a.yaw = -Math.PI - 0.02 + i * 0.1;
    const p = rig(a, i * 0.01, level);
    expect(p.steer[0]).toBeGreaterThan(0);
    expect(p.steer[0]).toBeLessThanOrEqual(0.73);
  }
});

it("keeps loaded wheel arches clear while the nose dips and the body rolls outwards", () => {
  for (const kind of passengerCars) {
    const rig = chassis(),
      a = { ...origin, kind, speed: 8 };
    const road = (x: number, y: number) => 0.04 * y + 0.02 * x + 0.008 * x * y;
    const p = rig(a, 0, road);
    let nose = 0,
      roll = 0,
      gap = 1;
    for (let i = 1; i <= 70; i++) {
      a.speed -= 0.08;
      a.travel += a.speed / 60;
      a.yaw += (a.speed * 0.12) / 60;
      rig(a, i / 60, road);
      nose = Math.min(nose, p.dive);
      roll = Math.max(roll, p.sway);
      for (let j = 0; j < 4; j++) {
        const x = j % 2 ? p.track : -p.track,
          y = j < 2 ? p.front : p.rear;
        const [, , dz] = rotate(
          { ...p, pitch: p.dive, bank: p.sway },
          x,
          y,
          2 * p.radius + 0.014 - p.radius * 1.85,
        );
        gap = Math.min(
          gap,
          p.heave + p.radius * 1.85 + dz - 2 * p.radius - p.lift[j],
        );
      }
    }
    expect(nose).toBeLessThan(-0.004);
    expect(roll).toBeGreaterThan(0.009);
    expect(gap, kind).toBeGreaterThan(0.001);
  }
});

it("loads the fork in opposition before a fast lean and keeps a walking pace turn direct", () => {
  function onset(speed: number, sign: number) {
    const solve = chassis(),
      a = { ...origin, kind: "sport", speed };
    const p = solve(a, 0, level);
    const locks = [];
    for (let i = 1; i <= 36; i++) {
      a.travel += speed / 60;
      a.yaw = sign * 0.115 * a.travel;
      solve(a, i / 60, level);
      locks.push(p.steer[0] * sign);
    }
    return { locks, p };
  }
  for (const side of [-1, 1]) {
    const { locks, p } = onset(5.4, side);
    expect(locks[0]).toBeLessThan(0);
    expect(locks[35]).toBeGreaterThan(0.14);
    expect(p.bank * side).toBeLessThan(-0.28);
    expect(p.headYaw * side).toBeGreaterThan(0.05);
    expect(onset(1.7, side).locks[0]).toBeGreaterThan(0);
  }
});

it("changes suspension frequency and settles after a kerb perturbation across frame rates", () => {
  function response(kind: string, fps: number) {
    const solve = chassis(),
      a = { ...origin, kind, speed: 2 };
    const p = solve(a, 0, level);
    let peak = 0;
    for (let i = 1; i <= fps * 3; i++) {
      a.travel = (i * 2) / fps;
      solve(a, i / fps, () => 0.08 + Math.min(0.01, (i / fps) * 0.1));
      peak = Math.max(peak, p.heave);
    }
    expect(Math.abs(p.heave)).toBeLessThan(0.00001);
    return peak;
  }
  const soft = response("tanker", 60);
  expect(soft).toBeGreaterThan(0.001);
  expect(soft).toBeGreaterThan(response("ebus", 60));
  expect(response("tanker", 30)).toBeCloseTo(soft, 4);
  expect(response("tanker", 120)).toBeCloseTo(soft, 4);
});

it("keeps the loaded tyre shoulder on the road at a sustained lean", () => {
  for (const [kind, width, rounded] of [
    ["sport", 0.147, true],
    ["commuter", 0.094, true],
    ["bike", 0.114, false],
  ] as const) {
    const p = drive(kind, 5, 0.16);
    const c = Math.cos(p.bank),
      s = Math.abs(Math.sin(p.bank));
    for (const i of [0, 2]) {
      const profile = rounded
        ? [
            [0, 1],
            [0.32, 0.977],
            [0.5, 0.86],
          ]
        : [[0.48, 1]];
      let gap = Infinity;
      for (const [x, r] of profile)
        for (let j = 0; j < 720; j++) {
          const t = (j * Math.PI) / 360;
          gap = Math.min(
            gap,
            c * (p.lift[i] + p.radius * (1 + r * Math.sin(t))) -
              s *
                (x * width * Math.cos(p.steer[i]) +
                  r * p.radius * Math.cos(t) * Math.sin(p.steer[i])),
          );
        }
      expect(gap, kind).toBeCloseTo(0, 4);
    }
  }
});
