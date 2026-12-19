import type { District } from "../data";
import type { Season } from "../climate";

export function palette(season: Season) {
  switch (season) {
    case "Summer":
      return [1.16, 0.97, 0.83];
    case "Monsoon":
      return [0.82, 1.04, 0.98];
    case "Post-monsoon":
      return [0.94, 1.02, 0.92];
    default:
      return [1, 1, 1];
  }
}

function inPark(ring: number[][], x: number, y: number) {
  let inside = false;
  for (let i = 0; i < ring.length; i++) {
    const [ax, ay] = ring[i],
      [bx, by] = ring[(i + 1) % ring.length];
    if (ay > y !== by > y && x < ax + ((y - ay) * (bx - ax)) / (by - ay))
      inside = !inside;
  }
  return inside;
}

type Bounds = { left: number; right: number; bottom: number; top: number };
function bounds(line: number[][]) {
  let left = Infinity,
    right = -Infinity,
    bottom = Infinity,
    top = -Infinity;
  for (const [x, y] of line) {
    left = Math.min(left, x);
    right = Math.max(right, x);
    bottom = Math.min(bottom, y);
    top = Math.max(top, y);
  }
  return { left, right, bottom, top };
}
function close(b: Bounds, x: number, y: number, margin: number) {
  return (
    x + margin > b.left &&
    x - margin < b.right &&
    y + margin > b.bottom &&
    y - margin < b.top
  );
}

function onPath(
  { width, line }: District["roads"][number],
  x: number,
  y: number,
) {
  const radius = width / 2 + (width >= 6 ? 1.3 : width >= 4 ? 0.93 : 0) + 0.43;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = line[i - 1],
      dx = line[i][0] - a,
      dy = line[i][1] - b;
    const t = Math.min(
      1,
      Math.max(0, ((x - a) * dx + (y - b) * dy) / (dx * dx + dy * dy || 1)),
    );
    if ((x - a - t * dx) ** 2 + (y - b - t * dy) ** 2 < radius * radius)
      return true;
  }
  return false;
}

export type Occupied = (x: number, y: number, margin: number) => boolean;
export type Clump = {
  x: number;
  y: number;
  key: number;
  height: number;
  kind: number;
};

// Fixed district cells keep root positions, colour and species stable when
// moving between chunks. Larger patches are interspersed with close turf.
export function clump(i: number, j: number): Clump {
  const seed = Math.sin(i * 45 + j * 739) * 7829;
  const x = i + seed - Math.floor(seed),
    y = j + 0.5 + 0.47 * Math.sin(seed * 78);
  const growth =
    0.5 +
    0.24 * Math.sin(0.58 * x + 0.33 * y) +
    0.17 * Math.sin(0.91 * y - 0.16 * x) +
    0.09 * Math.cos(seed);
  const height =
    0.08 + 0.145 * growth + 0.22 * growth ** 4 + 0.032 * Math.sin(seed * 5);
  return {
    key: -((i + 4096) * 8192 + j + 4096),
    x,
    y,
    height,
    kind: growth > 0.72 ? 2 : growth > 0.44 ? 1 : 0,
  };
}

export function lawn(
  data: Pick<District, "parks" | "roads" | "water">,
  occupied: Occupied = () => false,
) {
  const parks = data.parks.map((ring) => ({ ring, box: bounds(ring) }));
  const water = data.water.map((ring) => ({ ring, box: bounds(ring) }));
  const paths = data.roads.map((road) => ({
    road,
    box: bounds(road.line),
    margin: road.width / 2 + 1.74,
  }));
  function area(x: number, y: number, r: number) {
    const plots = parks.filter((p) => close(p.box, x, y, r));
    const routes = paths.filter((p) => close(p.box, x, y, r + p.margin));
    const ponds = water.filter((p) => close(p.box, x, y, r + 0.4));
    function clear(px: number, py: number, margin = 0.4) {
      return (
        !routes.some(
          (p) => close(p.box, px, py, p.margin) && onPath(p.road, px, py),
        ) &&
        !ponds.some((p) => close(p.box, px, py, 0) && inPark(p.ring, px, py)) &&
        !occupied(px, py, margin)
      );
    }
    function grass(i: number, j: number) {
      const tuft = clump(i, j);
      const { x: px, y: py } = tuft;
      return plots.some(
        (p) => close(p.box, px, py, 0) && inPark(p.ring, px, py),
      ) && clear(px, py)
        ? tuft
        : undefined;
    }
    return { grass, clear, empty: !plots.length };
  }
  function collect(x: number, y: number, r = 14) {
    const site = area(x, y, r);
    const plants: Clump[] = [];
    if (site.empty) return plants;
    for (let i = Math.floor(x) - r; i <= x + r; i++) {
      for (let j = Math.floor(y) - r; j <= y + r; j++) {
        const tuft = site.grass(i, j);
        if (tuft && (tuft.x - x) ** 2 + (tuft.y - y) ** 2 <= r * r)
          plants.push(tuft);
      }
    }
    return plants;
  }
  return Object.assign(collect, { area });
}
