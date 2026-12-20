import type { Destination } from "../engine/navigation/destination";
import { inDistrict } from "../coverage";

// Include the passenger's requested point as well as the reachable kerb.
// One eighth of the extent on each side keeps the pin and vehicle visible.
export function routeFrame(x: number, y: number, line: Destination["line"]) {
  let west = x,
    east = x,
    south = y,
    north = y;
  for (const [a, b] of line) {
    west = Math.min(west, a);
    east = Math.max(east, a);
    south = Math.min(south, b);
    north = Math.max(north, b);
  }
  const span = Math.max(600, 1.25 * Math.max(east - west, north - south));
  return {
    x: (west + east) / 2,
    y: (south + north) / 2,
    span,
    regional: !inDistrict(west, south) || !inDistrict(east, north),
  };
}
