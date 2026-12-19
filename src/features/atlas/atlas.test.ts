import { readFileSync } from "node:fs";
import { describe, it, expect } from "vitest";
import { changeTime, climate, ist } from "./climate";
import { district, coordinates } from "./data";
import { governor } from "./engine/quality";
import { buildingAt } from "./engine/pick";

describe("shared clock", () => {
  it("keeps Indian wall time independent of browser offset", () => {
    expect(ist(Date.UTC(2026, 11, 31, 20))).toBe("2027-01-01T01:30");
    expect(changeTime("2027-01-01T01:30")).toBe(Date.UTC(2026, 11, 31, 20));
    expect(changeTime("")).toBeUndefined();
    expect(changeTime("1000-01-01T00:00")).toBeUndefined();
  });
  it("changes seasonal weather with the local date", () => {
    expect(climate(Date.UTC(2026, 4, 31, 19)).weather).toBe("Rain");
    expect(climate(Date.UTC(2026, 11, 21)).weather).toBe("Clear");
  });
});
it("backs off under load and waits ten samples before restoring resolution", () => {
  const sample = governor(true);
  expect(sample(21, "Auto").scale).toBe(0.7);
  for (let i = 0; i < 9; i++) expect(sample(60, "Auto").scale).toBe(0.7);
  expect(sample(60, "Auto").scale).toBe(1);
  expect(sample(20, "High").error).toBe(8);
  expect(sample(60, "Eco").rate).toBe(30);
});
it("validates the shipped coverage and picks a real footprint", () => {
  expect(district.safeParse({ ground: [] }).success).toBe(false);
  const data = district.parse(
    JSON.parse(readFileSync("public/atlas/data.json", "utf8")),
  );
  const lake = data.places.find((p) => p.name === "Agara Lake");
  expect(lake).toBeDefined();
  if (lake)
    expect(coordinates(lake.x, lake.y)).toEqual(["12.92017", "77.64182"]);
  expect(buildingAt(data, -2045, -1270)?.flag).toBe("prior");
  expect(buildingAt(data, 3500, 55)).toBeUndefined();
});

it("backs off on long frames and follows resized viewports", () => {
  const sample = governor(false);
  expect(sample(55, "Auto", 50).scale).toBe(0.7);
  for (let i = 0; i < 10; i++) expect(sample(55, "Auto", 33).scale).toBe(0.7);
  expect(sample(55, "High", 50, true)).toMatchObject({
    bytes: 96 * 1048576,
    scale: 1.25,
  });
  expect(sample(55, "High", 50, false).bytes).toBe(192 * 1048576);
});
