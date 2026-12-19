import { expect, it } from "vitest";
import { legAngles, footCycle, solveChain } from "./gait";

it.each([
  [0, 0.843],
  [0.3, 0.76],
  [0.17, 0.4],
  [-0.27, 0.58],
])("plants the boot at (%f, %f) with a level sole", (y, z) => {
  const { hip, knee, ankle } = legAngles(y, z);
  expect(0.43 * Math.sin(hip) + 0.415 * Math.sin(hip + knee)).toBeCloseTo(y, 6);
  expect(0.43 * Math.cos(hip) + 0.415 * Math.cos(hip + knee)).toBeCloseTo(z, 6);
  expect(hip + knee + ankle).toBeCloseTo(0, 6);
});

it("matches ground velocity at lift-off and landing in either direction", () => {
  for (const stance of [0.345, 0.55, 0.61])
    for (const at of [stance, 1, -1, stance - 1]) {
      const x = (phase: number) => footCycle(phase, stance, 1.4).forward;
      const d = 1e-6;
      expect((x(at) - x(at - d)) / d).toBeCloseTo(-1.4, 3);
      expect((x(at + d) - x(at)) / d).toBeCloseTo(-1.4, 3);
    }
});

it("respects the bend direction and link lengths of different limb families", () => {
  for (const pole of [-1, 1]) {
    const u = 0.21,
      l = 0.235,
      { upper, lower } = solveChain(-0.095, 0.37, u, l, pole);
    expect(Math.sign(lower)).toBe(-pole);
    expect(u * Math.sin(upper) + l * Math.sin(upper + lower)).toBeCloseTo(
      -0.095,
      6,
    );
    expect(u * Math.cos(upper) + l * Math.cos(upper + lower)).toBeCloseTo(
      0.37,
      6,
    );
  }
});
