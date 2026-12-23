import { expect, it } from "vitest";
import { governor, shadowDistance } from "./quality";
it("concentrates Walk shadows locally while retaining aerial and inspection coverage", () => {
  expect(shadowDistance(true, "High")).toBe(185);
  expect(shadowDistance(true, "Auto")).toBe(92);
  expect(shadowDistance(true, "Eco")).toBe(64);
  for (const preference of ["High", "Auto", "Eco"])
    expect(shadowDistance(false, preference)).toBe(840);
});

it("waits longer after a step up that did not hold", () => {
  const sample = governor(false, 0);
  const until = () => {
    let samples = 1;
    while (sample(60, "Auto", 17).scale < 1) samples++;
    return samples;
  };
  expect(until()).toBe(10);
  expect(sample(20, "Auto", 60).scale).toBe(0.7);
  expect(until()).toBe(30);
});

it("trims detail only after performance stays low", () => {
  const sample = governor(false);
  const slow = () => sample(30, "Auto", 50);
  for (let i = 0; i < 5; i++) expect(slow().lean).toBe(false);
  expect(slow().lean).toBe(true);
  expect(sample(30, "Eco").lean).toBe(false);
});

it("is lean from the first sample on hardware that starts low", () => {
  expect(governor(false, 0)(40, "Auto").lean).toBe(true);
});
