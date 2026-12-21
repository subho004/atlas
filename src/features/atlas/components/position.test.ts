import type { District } from "../data";
import { expect, it } from "vitest";
import { regions } from "./geography";
import { compass, nearbyStreet, position } from "./position";

it("locates all regional references independently of any selected destination", () => {
  for (const region of regions)
    for (const [area, , x, y] of region.areas) {
      const fix = position(x, y);
      expect(fix.marker.area).toBe(area);
      expect(fix.marker.region).toBe(region.name);
      expect(fix.offset).toBe("At");
    }
});

it("reports the player's displacement from the landmark independently of facing", () => {
  const [, , x, y] = regions[0].areas[0];
  expect(position(x + 30, y + 40).offset).toBe("50 m NE of");
  expect(compass(-90)).toBe("W");
  expect(compass(360)).toBe("N");
  expect(position(32000, 48000).label).toContain("km");
});

it("keeps the previous landmark near a tie but switches on arrival", () => {
  const near = position(0, 0).marker;
  const other = { ...near, x: near.x + 12 };
  expect(position(near.x - 60, near.y, other).marker).toBe(other);
  expect(position(near.x, near.y, other).marker).toBe(near);
});

it("uses the closest named segment and ignores distant or unavailable roads", () => {
  const roads: District["roads"] = [
    {
      name: "Cross",
      width: 8,
      line: [
        [-90, 0],
        [150, 0],
      ],
    },
    {
      name: "Main",
      width: 6,
      line: [
        [62, -70],
        [62, 80],
      ],
    },
  ];
  expect(nearbyStreet(roads, 65, 7)).toBe("Main");
  expect(nearbyStreet(roads, -66, 8)).toBe("Cross");
  expect(nearbyStreet(roads, -66, 15)).toBeUndefined();
  expect(nearbyStreet(roads, 8000, 0)).toBeUndefined();
  expect(nearbyStreet(undefined, 0, 0)).toBeUndefined();
});
