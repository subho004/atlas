import { asset } from "@/lib/assets";
import { z } from "zod";
const n = z.number();
const xyz = z.tuple([n, n, n]);
const four = z.tuple([n, n, n, n]);
const deck = z.object({
  tracks: z.array(z.array(xyz)),
  piers: z.array(four),
  stations: z.array(four),
});
export type Deck = z.infer<typeof deck>;
export async function viaduct(signal: AbortSignal) {
  const res = await fetch(asset("/atlas/metro.json"), { signal });
  if (!res.ok) throw Error("Rail geometry unavailable");
  return deck.parse(await res.json());
}
export function envelope(
  data: Deck,
  add: (o: { ring: number[][]; top: number; overhead: boolean }) => void,
) {
  function box(
    x: number,
    y: number,
    u: number,
    v: number,
    w: number,
    top: number,
    overhead = true,
  ) {
    const r = w / Math.hypot(u, v);
    add({
      ring: [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([a, b]) => [x + a * u - b * v * r, y + a * v + b * u * r]),
      top,
      overhead,
    });
  }
  for (const path of data.tracks)
    for (let i = 1; i < path.length; i++) {
      const [x, y, z] = path[i - 1],
        [a, b, h] = path[i];
      if (x !== a || y !== b)
        box(
          (a + x) / 2,
          (b + y) / 2,
          (a - x) / 2,
          (b - y) / 2,
          3.5,
          Math.max(z, h) + 5,
        );
    }
  for (const [x, y, z, yaw] of data.stations)
    box(x, y, -Math.sin(yaw) * 73, Math.cos(yaw) * 73, 9, z + 7.3);
  for (const [x, y, , z] of data.piers) box(x, y, 1, 0, 1, z, false);
}
