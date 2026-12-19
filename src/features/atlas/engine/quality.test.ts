import { expect, it } from "vitest";
import { shadowDistance } from "./quality";
it("concentrates Walk shadows locally while retaining aerial and inspection coverage", () => {
  expect(shadowDistance(true, "High")).toBe(185);
  expect(shadowDistance(true, "Auto")).toBe(92);
  expect(shadowDistance(true, "Eco")).toBe(64);
  for (const preference of ["High", "Auto", "Eco"])
    expect(shadowDistance(false, preference)).toBe(840);
});
