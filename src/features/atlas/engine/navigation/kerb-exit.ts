import { cellSize, inDistrict } from "../../coverage";
import { streetSites } from "../street-detail-sites";
import { clearOfPaint, type StopCheck } from "../living/stop-clearance";
import { indexObstacles, type Point } from "./obstacles";
import type { Streets, RegionalAccess } from "./passenger-access";
import { loadWalkCell, walkBounds } from "./regional-walk";

// Check the whole step from the vehicle's left door to a clear verge. A
// clear destination point on the far side of a wall is not an exit.
export function kerbExit(
  streets: Streets,
  x: number,
  y: number,
  yaw: number,
  occupied?: (p: Point) => boolean,
) {
  const u = -Math.cos(yaw),
    v = -Math.sin(yaw);
  if (streets.obstructed(x, y, 0.76)) return;
  // Step straight through the door first. On a busy verge the passenger
  // can angle around a waiting pedestrian, never through the passenger car.
  for (const slope of occupied ? [0, 0.45, -0.45, 0.85, -0.85] : [0]) {
    for (let d = 0.5; d <= 9; d += 0.5) {
      const along = slope * Math.max(0, d - 1);
      const px = x + u * d - v * along,
        py = y + v * d + u * along;
      if (
        streets.obstructed(px, py, 0.6) ||
        !clearOfPaint(px, py, 0.35) ||
        occupied?.({ x: px, y: py })
      )
        break;
      if (d >= 1.5 && !streets.onRoad(px, py, 0.35)) return { x: px, y: py };
    }
  }
}

// Use one temporary obstacle index for a distant stop. Loading through the
// renderer would evict/retain live meshes while the player is still at origin.
export async function destinationExit(
  access: RegionalAccess,
  pin: Point,
  signal: AbortSignal,
): Promise<StopCheck> {
  const { x, y } = pin;
  // walkWindow.destination also checks neighbours within 0.4 m. Probe
  // inside the requested cell so an unloaded neighbour cannot hide it.
  const home = inDistrict(x, y);
  const center = (v: number) => (Math.floor(v / cellSize) + 0.5) * cellSize;
  const inside = home ? inDistrict : walkBounds(x, y).inside;
  let index = access.at(home ? { x: 0, y: 0 } : { x: center(x), y: center(y) });
  if (!index && !home && access.ground) {
    const cell = await loadWalkCell(x, y, access.ground, signal);
    signal.throwIfAborted();
    const { poles, trees } = streetSites(cell);
    index = indexObstacles({
      ...cell,
      trunks: [...cell.trunks, ...trees],
      poles,
    });
  }
  return (a, b, yaw) => {
    if (!index || !inside(a, b)) return false;
    const p = kerbExit(index, a, b, yaw);
    return !!p && inside(p.x, p.y);
  };
}
