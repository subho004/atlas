import { asset } from "@/lib/assets";
import { z } from "zod";
import { cellKey, cellSize, inCoverage, inDistrict } from "../../coverage";
import { isPoint } from "../../data";
import { inFlight } from "./in-flight";
import type { District } from "./obstacles";

export function walkBounds(x: number, y: number) {
  const west = Math.floor(x / cellSize) * cellSize,
    south = Math.floor(y / cellSize) * cellSize;
  const east = west + cellSize,
    north = south + cellSize;
  return {
    inside: (a: number, b: number) =>
      a >= west + 2 && a <= east - 2 && b >= south + 2 && b <= north - 2,
    valid: (p: unknown): p is [number, number] =>
      isPoint(p) &&
      p[0] >= west &&
      p[0] <= east &&
      p[1] >= south &&
      p[1] <= north,
  };
}

// One point validator per line or ring: a custom schema per point cost twice as
// long on dense cells.
function schema(valid: (p: unknown) => p is [number, number]) {
  const path = (length: number) =>
    z.custom<[number, number][]>(
      (v) => Array.isArray(v) && v.length >= length && v.every(valid),
    );
  const ring = path(3);
  return z.object({
    buildings: z.array(z.tuple([z.number().positive(), ring])),
    roads: z.array(z.tuple([z.number().positive(), path(2), z.string()])),
    water: z.array(ring),
    trunks: z.array(z.custom<[number, number]>(valid)),
  });
}

// Street detail, roofs, collision and drop-off checks often want a cell at the
// same moment.
const cell = inFlight(async (key: string, signal: AbortSignal) => {
  // A stalled request must not be shared with every later retry. This ends
  // before the shortest caller deadline.
  const response = await fetch(asset("/atlas/obstacles/") + key + ".bin", {
    signal: AbortSignal.any([signal, AbortSignal.timeout(11_000)]),
  });
  if (!response.ok || !response.body) throw Error("Unavailable walk cell");
  const json: unknown = await new Response(
    response.body.pipeThrough(new DecompressionStream("gzip")),
  ).json();
  signal.throwIfAborted();
  const [east, north] = key.split("_").map(Number);
  return schema(walkBounds(east * cellSize, north * cellSize).valid).parse(
    json,
  );
});

export async function loadWalkCell(
  x: number,
  y: number,
  ground: number[][],
  signal: AbortSignal,
): Promise<District> {
  if (!inCoverage(x, y) || inDistrict(x, y))
    throw RangeError("Outside regional walk coverage");
  const { buildings, roads, water, trunks } = await cell(cellKey(x, y), signal);
  return {
    ground,
    water,
    trunks,
    regionalWater: true,
    inside: walkBounds(x, y).inside,
    buildings: buildings.map(([height, ring]) => ({ height, ring })),
    roads: roads.map(([width, line]) => ({ width, line })),
  };
}
