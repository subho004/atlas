import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { fleetKinds, fleetStyle } from "./fleet-style";
import {
  cellWidth,
  cellHeight,
  fleetView,
  overhead,
  projection,
} from "./fleet-views";

it("matches the distant atlas dimensions and maps every model to its own row", () => {
  const image = readFileSync("public/atlas/fleet-views.webp");
  // Lossless WebP: a signature byte, then width - 1 and height - 1 in 14 bits.
  expect(image.toString("ascii", 12, 16)).toBe("VP8L");
  const size = image.readUInt32LE(21);
  expect((size & 0x3fff) + 1).toBe(cellWidth * (overhead + 1) * 2);
  expect(((size >>> 14) & 0x3fff) + 1).toBe(cellHeight * fleetKinds.length);
  expect(new Set(fleetKinds).size).toBe(fleetKinds.length);
});
it("picks the facing from the vehicle to the eye, including at the edges of a wide lens", () => {
  expect(fleetView(0, 0, 50, 2)).toBe(0);
  expect(fleetView(0, 50, 0, 2)).toBe(3);
  expect(fleetView(-Math.PI / 2, 50, 0, 2)).toBe(0);
  expect(fleetView(Math.PI, 0, 50, 2)).toBe(6);
  expect(fleetView(0, 0, 5, 15)).toBe(overhead);
  expect(fleetView(0, 0, 0, 40)).toBe(overhead);
  expect(fleetView(-0.04, 0, 80, 2)).toBe(0);
});
it("retains dimensions for front, side and aerial views of a long bus and a narrow scooter", () => {
  for (const kind of ["ebus", "stepthrough"]) {
    const style = fleetStyle(kind, 9);
    expect(projection(style, 0).width).toBeCloseTo(style.width);
    expect(projection(style, 3).width).toBeCloseTo(style.length);
    expect(projection(style, overhead)).toMatchObject({
      width: style.length,
      height: style.width,
    });
    for (let i = 0; i < overhead; i++)
      expect(projection(style, i).height).toBeGreaterThanOrEqual(style.height);
  }
});

it("keeps the front of long vehicles close to road level even in oblique views", () => {
  for (const kind of fleetKinds) {
    const spec = fleetStyle(kind, 0);
    for (let i = 0; i < overhead; i++) {
      const lowered = (projection(spec, i).height - spec.height) * 0.5;
      expect(lowered, kind).toBeLessThan(0.07);
    }
  }
});
