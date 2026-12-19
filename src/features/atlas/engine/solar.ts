import type { JulianDate, Matrix4 } from "cesium";
import type { Library } from "./environment";

const refractionMinutes = 34;
export const discRadius = 16 / 60;
export const sunVisible = (elevation: number) =>
  elevation > -(discRadius + refractionMinutes / 60);

export function solarTracker(C: Library, toLocal: Matrix4) {
  const rotation = new C.Matrix3();
  const direction = new C.Cartesian3();
  return (instant: JulianDate) => {
    const fixed = C.Transforms.computeIcrfToFixedMatrix(instant, rotation);
    if (!fixed) C.Transforms.computeTemeToPseudoFixedMatrix(instant, rotation);
    C.Simon1994PlanetaryPositions.computeSunPositionInEarthInertialFrame(
      instant,
      direction,
    );
    C.Matrix3.multiplyByVector(rotation, direction, direction);
    C.Matrix4.multiplyByPointAsVector(toLocal, direction, direction);
    const { x: east, y: north, z: up } = direction;
    return {
      elevation: C.Math.toDegrees(Math.atan2(up, Math.hypot(east, north))),
      azimuth: (C.Math.toDegrees(Math.atan2(east, north)) + 360) % 360,
      precise: !!fixed,
    };
  };
}

export function solarBearing(azimuth: number) {
  const compass = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  return (
    (Math.round(azimuth) % 360) + "° " + compass[Math.round(azimuth / 45) % 8]
  );
}

// Vertical offset of a unit ray. Refraction changes the apparent disc,
// while the underlying astronomical direction still drives the scene.
export function discLift(elevation: number) {
  if (elevation <= -2 || elevation >= 85) return 0;
  const h = Math.max(-0.575, elevation);
  const rad = Math.PI / 180;
  const cot = h > 5 ? 1 / Math.tan(h * rad) : 0;
  const arcseconds =
    h > 5
      ? cot * (58.1 - 0.07 * cot ** 2 + 0.000086 * cot ** 4)
      : 1735 + h * (-518.2 + h * (103.4 + h * (-12.79 + h * 0.711)));
  const bend = (rad * Math.min(refractionMinutes * 60, arcseconds)) / 3600;
  return Math.sin(bend) / Math.cos(elevation * rad + bend);
}
