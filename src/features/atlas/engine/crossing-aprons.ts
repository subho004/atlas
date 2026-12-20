import type { indexObstacles } from "./navigation/obstacles";
import { paintedIn } from "./living/stop-clearance";
import { streetMesh } from "./street-detail-mesh";
import { size } from "./street-detail-sites";

export type Access = Pick<
  ReturnType<typeof indexObstacles>,
  "footBlocked" | "obstructed"
>;

// Only add a tactile treatment on a verified clear pavement approach.
// Reuse the exported zebra widths. Never extend them across adjacent lanes.
export function crossingAprons(
  grid: number[][],
  i: number,
  j: number,
  access: Access,
  eco: boolean,
) {
  const spans = paintedIn(i * size, j * size, size);
  if (!spans.length) return;
  const mesh = streetMesh(grid);
  for (const { x, y, u, v, half } of spans) {
    const offset = half + 0.65;
    // Some approaches have a crossing sign on the centre line. Try a
    // strip beside it while staying inside the 2.55 m painted width.
    const candidates = [0, -0.88, 0.88].map((shift) => {
      const cx = x + shift * u,
        cy = y + shift * v;
      const ends = [];
      for (const side of [-1, 1]) {
        const a = cx - side * v * offset,
          b = cy + side * u * offset;
        if (access.footBlocked(a, b, 0.58)) continue;
        let clear = true;
        for (let d = 0; d < offset; d += 0.35) {
          if (access.obstructed(cx - side * d * v, cy + side * d * u, 0.43)) {
            clear = false;
            break;
          }
        }
        if (clear) ends.push({ a, b });
      }
      return ends;
    });
    // Prefer matching pairs. A split carriageway can have one accessible
    // approach and a lane at its other end. Never put a pad on that lane.
    const ends = candidates.reduce((a, b) => (a.length >= b.length ? a : b));
    for (const { a, b } of ends) {
      // Paving is 5 cm above the DEM. Shallow slopes follow terrain at
      // each corner, even when a stripe lands on a sloping side road.
      mesh.box(a, b, u, v, 0.72, 0.86, 0.097, 0.046, 0x867765, true);
      mesh.box(a, b, u, v, 0.62, 0.76, 0.105, 0, 0xc29b5a, true);
      if (eco) continue;
      for (let k = -2; k <= 2; k++) {
        const s = k * 0.126;
        for (let row = -2; row <= 2; row++) {
          const t = row * 0.146;
          mesh.box(
            a + s * u - t * v,
            b + s * v + t * u,
            u,
            v,
            0.06,
            0.06,
            0.115,
            0,
            0xeac376,
            true,
          );
        }
      }
    }
  }
  return mesh.indices.length ? mesh : undefined;
}
