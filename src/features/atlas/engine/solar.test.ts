// @vitest-environment node
import * as C from "cesium";
import { expect, it, vi } from "vitest";
import { solarTracker, discLift, solarBearing, sunVisible } from "./solar";

const frame = C.Transforms.eastNorthUpToFixedFrame(
  C.Cartesian3.fromDegrees(77.64, 12.915, 900),
);
const local = C.Matrix4.inverseTransformation(frame, new C.Matrix4());

it.each([
  ["03-20T07:30", 93.82, 15.29],
  ["03-20T17:00", 264.86, 21.14],
  ["06-21T12:21", 0.26, 79.48],
  ["12-22T12:18", 180.05, 53.65],
  ["12-22T17:00", 242.2, 12.1],
])(
  "tracks the Bengaluru sun at %s IST while earth orientation loads",
  (time, bearing, elevation) => {
    vi.spyOn(C.Transforms, "computeIcrfToFixedMatrix").mockReturnValue(
      undefined,
    );
    const track = solarTracker(C, local);
    const actual = track(
      C.JulianDate.fromIso8601("2026-" + time + ":00+05:30"),
    );
    expect(Math.abs(actual.elevation - elevation)).toBeLessThan(0.5);
    const delta = Math.abs(((actual.azimuth - bearing + 540) % 360) - 180);
    expect(delta).toBeLessThan(elevation > 75 ? 3 : 1);
  },
);

it("lifts the upper limb to the horizon at conventional sunrise and leaves the zenith fixed", () => {
  const h = C.Math.toRadians(-50 / 60);
  const top = Math.atan2(Math.sin(h) + discLift(-50 / 60), Math.cos(h));
  expect(C.Math.toDegrees(top)).toBeCloseTo(-16 / 60, 2);
  expect(discLift(0)).toBeGreaterThan(discLift(10));
  expect(discLift(90)).toBe(0);
  expect(discLift(-90)).toBe(0);
});

it("rounds clockwise bearings across true north", () => {
  expect(solarBearing(359.9)).toBe("0° N");
  expect(solarBearing(117.35)).toBe("117° SE");
  expect(solarBearing(264.86)).toBe("265° W");
});

it("switches to the daytime icon once the upper limb clears the horizon", () => {
  expect(sunVisible(-0.84)).toBe(false);
  expect(sunVisible(-0.83)).toBe(true);
  expect(sunVisible(-0.058)).toBe(true);
});
