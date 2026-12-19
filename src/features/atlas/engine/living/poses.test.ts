import { expect, it } from "vitest";
import { faceMotion, phoneGrip, seatedArm } from "./poses";
import { armSwing } from "./biped";

it("keeps the jaw still when listening, varies syllables and looks toward the speaker", () => {
  const sample = (talk: number, attention: number, reduced = false) =>
    Array.from({ length: 241 }, (_, i) =>
      faceMotion(i / 60, 23, 0, 0, attention, talk, 0, reduced),
    );
  const idle = sample(0, 0);
  expect(idle.every((pose) => pose.jaw === 0)).toBe(true);
  const speech = sample(1, 0.9);
  expect(speech.every((pose) => pose.jaw >= -0.09 && pose.jaw <= 0)).toBe(true);
  expect(speech.filter((pose) => pose.jaw < -0.057).length).toBeGreaterThan(10);
  expect(speech.filter((pose) => pose.jaw === 0).length).toBeGreaterThan(20);
  expect(speech.every((pose) => pose.gaze < 0 && pose.yaw > 0)).toBe(true);
  expect(sample(1, -0.9).every((pose) => pose.gaze > 0 && pose.yaw < 0)).toBe(
    true,
  );
  expect(
    sample(1, 1, true).every((pose) => !pose.jaw && !pose.blink && !pose.yaw),
  ).toBe(true);
});

it("takes the handset from rest toward the eyes with continuous flexion", () => {
  const arm = armSwing(
    { phase: 0, move: 0, run: 0, breath: 0, time: 1 },
    1,
    7,
    false,
    false,
  );
  const rest = phoneGrip(arm, 0);
  const lifted = phoneGrip(arm, 1);
  const halfway = phoneGrip(arm, 0.5);
  expect(rest.elbow).toBe(arm.elbow);
  expect(halfway.elbow).toBeCloseTo((rest.elbow + lifted.elbow) / 2);
  const upper = lifted.shoulder;
  const lower = upper + lifted.elbow;
  const height = 0.421 - 0.29 * Math.cos(upper) - 0.305 * Math.cos(lower);
  const reach = 0.29 * Math.sin(upper) + 0.305 * Math.sin(lower);
  expect(height).toBeGreaterThan(0.33);
  expect(height).toBeLessThan(0.55);
  expect(reach).toBeGreaterThan(0.3);
  expect(reach).toBeLessThan(0.45);
  expect(lifted.roll).toBeLessThan(-0.95);
});

it("places a resting wrist over the thigh for different knee heights", () => {
  for (const hip of [1.28, 1.47, 1.57, 1.7])
    for (const lean of [0.05, 0.15, 0.26]) {
      const { upper, lower } = seatedArm(hip, lean);
      const down = 0.29 * Math.cos(upper) + 0.238 * Math.cos(upper + lower);
      const forward = 0.29 * Math.sin(upper) + 0.238 * Math.sin(upper + lower);
      const thigh = -0.43 * Math.cos(hip) * 0.74;
      const shoulder =
        0.095 + 0.146 * Math.cos(lean * 0.43) + 0.18 * Math.cos(lean);
      expect(shoulder - down - thigh).toBeCloseTo(0.124, 3);
      expect(forward).toBeGreaterThan(0.18);
      expect(forward).toBeLessThan(0.3);
      expect(lower).toBeGreaterThan(0.9);
    }
});
