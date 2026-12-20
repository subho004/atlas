import { kerbExit } from "./kerb-exit";
import type { Destination } from "./destination";
import type { Point, indexObstacles } from "./obstacles";
import { wrap } from "./pose";
import { distance } from "../living/network";
import { hire } from "../living/city-drive";
import { overlaps } from "../living/spacing";
import type { Rider } from "../living/routing";
export type Streets = ReturnType<typeof indexObstacles>;
export type RegionalAccess = {
  streets: () => Streets;
  ground?: number[][];
  at: (p: Point) => Streets | undefined;
  room?: (point: Point) => boolean;
  ready: (p: Point) => boolean;
};
const rad = Math.PI / 180;
export type Source = Point & { id: number };
export type Ride = {
  available: boolean;
  riding: boolean;
  source?: Source;
  enter: () => void;
  hail?: boolean;
  notice?: string;
  enterAuto?: () => void | Promise<string | undefined>;
  vehicle?: "car" | "auto";
  destination?: Destination;
  finalWalk?: {
    name: string;
    bearing: number;
    metres: number;
    dismiss: () => void;
  };
  routeTo?: (
    x: number,
    y: number,
    name: string,
  ) => string | undefined | Promise<string | undefined>;
  cancelRoute?: () => void;
  options?: { x: number; y: number; name: string }[];
  suggested?: { x: number; y: number; name: string };
  exit: () => void;
  brake: (held: boolean) => void;
  release: () => void;
};

export async function pickup(
  position: Point,
  signal: AbortSignal,
  regional: RegionalAccess,
  actors: () => Rider[] | undefined,
) {
  const { cityPickup } = await import("../living/city-route");
  const point = await cityPickup(position, signal, (x, y, heading) => {
    const area = regional.at({ x, y });
    if (!area || area.obstructed(x, y, 0.75)) return false;
    const box = { x, y, yaw: -heading * rad, width: 1.5, length: 2.78 };
    return !actors()?.some((a) => overlaps(a, box));
  });
  if (!point || !regional.ready(point)) return;
  const car = hire(point);
  if (!actors()?.some((a) => overlaps(a, car))) return car;
}

export function dropOff(
  source: Point,
  origin: Point,
  streets: Streets,
  regional: RegionalAccess | undefined,
  occupied: (p: Point) => boolean,
  arrivalYaw?: number,
) {
  function clear(p: Point) {
    const index = regional ? regional.at(p) : streets;
    return (
      index &&
      distance(source, p) <= 15 &&
      !index.obstructed(p.x, p.y, 0.55) &&
      (arrivalYaw === undefined || !index.onRoad(p.x, p.y, 0.32)) &&
      !occupied(p)
    );
  }
  if (arrivalYaw !== undefined) {
    const verge = kerbExit(streets, source.x, source.y, arrivalYaw, occupied);
    // Never fall back to a radial teleport across a wall or passing traffic.
    return verge && clear(verge) ? verge : undefined;
  }
  try {
    const landing = streets.spawn(source.x, source.y, occupied);
    if (clear(landing)) return landing;
  } catch {
    // A clipped road or occupied verge can have no default landing.
  }
  if (clear(origin)) return origin;
  for (let r = 1.8; r <= 12; r += 0.6)
    for (let i = 0; i < 16; i++) {
      const point = {
        x: source.x + r * Math.cos((i * Math.PI) / 8),
        y: source.y + r * Math.sin((i * Math.PI) / 8),
      };
      if (clear(point)) return point;
    }
}

// Retract before walls and fixtures. A roof view keeps the lens clear of
// even a tall rickshaw canopy when a chase camera would intersect a wall.
export function vehicleCamera(
  p: Point & {
    feetZ: number;
    heading: number;
    orbit: number;
    drive?: { seatHeading?: number };
  },
  chase: boolean,
  occupied: (x: number, y: number, margin: number) => boolean,
) {
  const heading = wrap(p.heading + p.orbit);
  const dx = Math.sin(heading * rad),
    dy = Math.cos(heading * rad);
  // Both rickshaw skins have a rear bench centred at y=-.682 and
  // a central driver at y=.248. Sit to the left of the driver's shoulder.
  const seat = p.drive?.seatHeading;
  if (!chase && seat !== undefined) {
    const angle = seat * rad;
    return {
      x: p.x - 0.34 * Math.cos(angle) - 0.59 * Math.sin(angle),
      y: p.y + 0.34 * Math.sin(angle) - 0.59 * Math.cos(angle),
      z: p.feetZ + 1.43,
      heading,
      pitch: -4,
    };
  }
  let range = 0;
  if (chase) {
    for (let r = 0.4; r <= 7.3; r += 0.4) {
      if (occupied(p.x - dx * r, p.y - dy * r, 0.25)) break;
      if (r > 3.2) range = r;
    }
  }
  return {
    x: p.x - dx * range,
    y: p.y - dy * range,
    z: p.feetZ + 2.08 + range * 0.25,
    heading,
    pitch: range ? -14 : -6,
  };
}
