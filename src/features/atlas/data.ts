import { asset } from "@/lib/assets";
import { z } from "zod";

// JSON owns these dense, read-only tuples. Validate in place instead of
// expanding each coordinate into another growable array while loading.
export function isPoint(value: unknown): value is [number, number] {
  return (
    Array.isArray(value) &&
    value.length === 2 &&
    Number.isFinite(value[0]) &&
    Number.isFinite(value[1])
  );
}
const point = z.custom<[number, number]>(isPoint);
const fixture = z.custom<[number, number, number, number, number, number]>(
  (value) => {
    if (!Array.isArray(value) || value.length !== 6) return false;
    for (const n of value) if (!Number.isFinite(n)) return false;
    const [, , dx, dy, depth, height] = value;
    return (dx !== 0 || dy !== 0) && depth > 0 && height > 0;
  },
);
const ring = z.array(point).min(3);
export const district = z.object({
  buildings: z
    .array(
      z.object({
        ring,
        height: z.number().positive(),
        flag: z.string(),
        id: z.string(),
      }),
    )
    .nonempty(),
  roads: z
    .array(
      z.object({
        line: z.array(point).min(2),
        width: z.number().positive(),
        name: z.string(),
      }),
    )
    .nonempty(),
  parks: z.array(ring),
  water: z.array(ring).nonempty(),
  trees: z.array(point),
  places: z.array(z.object({ name: z.string(), x: z.number(), y: z.number() })),
  ground: z.array(z.array(z.number()).length(129)).length(129),
});
export type District = z.infer<typeof district>;
export type Place = District["places"][number];

export async function loadDistrict(signal: AbortSignal) {
  const [response, trees, dimensions, posts, furniture] = await Promise.all([
    fetch(asset("/atlas/data.json"), { signal }),
    fetch(asset("/atlas/tiles/trees.json"), { signal }),
    fetch(asset("/atlas/sizes.bin"), { signal }),
    fetch(asset("/atlas/tiles/poles.json"), { signal }),
    fetch(asset("/atlas/tiles/fixtures.json"), { signal }),
  ]);
  if (!response.ok || !trees.ok || !dimensions.ok || !posts.ok || !furniture.ok)
    throw new Error("District unavailable");
  const trunks = z.array(point).parse(await trees.json()),
    sizes = new Uint8Array(await dimensions.arrayBuffer());
  if (sizes.length !== trunks.length * 2)
    throw new Error("Mismatched tree records");
  return {
    ...district.parse(await response.json()),
    trunks,
    sizes,
    fixtures: z.array(fixture).parse(await furniture.json()),
    poles: z.array(point).parse(await posts.json()),
  };
}

export function coordinates(x: number, y: number) {
  return [(12.915 + y / 110640).toFixed(5), (77.64 + x / 108540).toFixed(5)];
}
