import { expect, it } from "vitest";
import { features } from "./feature-catalogue";

it("keeps guide entries distinct, brief and traceable to a player control", () => {
  expect(new Set(features.map((feature) => feature.id)).size).toBe(
    features.length,
  );
  for (const entry of features) {
    expect(entry.id).toMatch(/^[a-z][a-z0-9-]*$/);
    expect(entry.location.trim()).not.toBe("");
    expect(entry.description.trim().split(/\s+/).length).toBeLessThanOrEqual(
      12,
    );
    if (entry.status === "Coming soon") expect(entry.action).toBeUndefined();
  }
});

it("keeps restricted geography, broadcast and passenger experiences labelled", () => {
  for (const id of ["nandi", "fm", "usb", "board", "metro"]) {
    expect(features.find((feature) => feature.id === id)?.status).toBe(
      "Limited",
    );
  }
});
