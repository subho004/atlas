import { z } from "zod";
import { cellKey, cellSize, inCoverage, inDistrict } from "../../coverage";
import { isPoint } from "../../data";
import type { District } from "./obstacles";

export function walkBounds(x: number, y: number) {
  const west = Math.floor(x / cellSize) * cellSize,
    south = Math.floor(y / cellSize) * cellSize;
  const east = west + cellSize,
    north = south + cellSize;
  return {
    inside: (a: number, b: number) =>
      a >= west + 2 && a <= east - 2 && b >= south + 2 && b <= north - 2,
    valid: (p: unknown) =>
      isPoint(p) &&
      p[0] >= west &&
      p[0] <= east &&
      p[1] >= south &&
      p[1] <= north,
  };
}

export async function loadWalkCell(
  x: number,
  y: number,
  ground: number[][],
  signal: AbortSignal,
): Promise<District> {
  if (!inCoverage(x, y) || inDistrict(x, y))
    throw RangeError("Outside regional walk coverage");
  const bounds = walkBounds(x, y);
  const response = await fetch("/atlas/obstacles/" + cellKey(x, y) + ".bin", {
    signal,
  });
  if (!response.ok || !response.body) throw Error("Unavailable walk cell");
  const json: unknown = await new Response(
    response.body.pipeThrough(new DecompressionStream("gzip")),
  ).json();
  signal.throwIfAborted();
  const point = z.custom<[number, number]>(bounds.valid);
  const ring = z.array(point).min(3);
  const schema = z.object({
    buildings: z.array(z.tuple([z.number().positive(), ring])),
    roads: z.array(
      z.tuple([z.number().positive(), z.array(point).min(2), z.string()]),
    ),
    water: z.array(ring),
    trunks: z.array(point),
  });
  const { buildings, roads, water, trunks } = schema.parse(json);
  return {
    ground,
    water,
    trunks,
    regionalWater: true,
    inside: bounds.inside,
    buildings: buildings.map(([height, ring]) => ({ height, ring })),
    roads: roads.map(([width, line]) => ({ width, line })),
  };
}
