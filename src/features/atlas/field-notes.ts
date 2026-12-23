import { asset } from "@/lib/assets";
import { z } from "zod";
import { ist } from "./climate";
import { clampEast, clampNorth, inCoverage } from "./coverage";
import {
  cell,
  describe,
  layers,
  provenance,
  reading,
  type Grid,
} from "./intelligence";

const key = "atlas.field-notes.v1";
export const capacity = 12;
const label = z.string().min(1).max(100);
const observation = z
  .strictObject({
    x: z.number(),
    y: z.number(),
    heading: z.number().min(0).max(360),
    altitude: z.number().min(0).max(10000),
    scene: z.iso.datetime({ local: true, precision: -1 }),
    anchor: label,
    name: label,
    source: label,
    value: label,
  })
  .refine(({ x, y }) => inCoverage(x, y));
export type Observation = z.infer<typeof observation>;
export function identity(note: Observation) {
  return JSON.stringify([
    note.name,
    note.source,
    cell(note.x, note.y),
    note.scene,
  ]);
}
const schema = z
  .array(observation)
  .max(capacity)
  .refine((items) => new Set(items.map(identity)).size === items.length);
type Notebook = { items: Observation[]; snapshot: string | null };

export function readNotes(): Notebook | undefined {
  try {
    const snapshot = localStorage.getItem(key);
    if (snapshot && snapshot.length > 16384) return;
    const items = schema.parse(JSON.parse(snapshot ?? "[]"));
    return { items, snapshot };
  } catch {
    return undefined;
  }
}

export function writeNotes(book: Notebook, items: Observation[]) {
  if (items.length > capacity)
    throw Error("Notebook full. Remove an observation first.");
  const checked = schema.safeParse(items);
  if (!checked.success)
    throw Error(
      "Check this observation. Each layer can be saved once per cell and scene minute.",
    );
  const snapshot = JSON.stringify(checked.data);
  try {
    if (localStorage.getItem(key) !== book.snapshot) throw Error();
    localStorage.setItem(key, snapshot);
  } catch {
    throw Error(
      "Could not save. Reopen City Intelligence if another tab made changes, or check browser storage.",
    );
  }
  return { items: checked.data, snapshot };
}

type Sample = {
  x: number;
  y: number;
  now: number;
  heading: number;
  altitude: number;
  anchor: string;
};
export function recordSample(
  grid: Grid,
  layer: number,
  { now, heading, ...sample }: Sample,
): Observation {
  const value = reading(grid, cell(sample.x, sample.y), layer);
  if (value === undefined)
    throw Error("Pick a cell with data to save an observation.");
  return {
    ...sample,
    heading: ((heading % 360) + 360) % 360,
    scene: ist(now),
    name: layers[layer][0],
    source: provenance(layer),
    value: describe(layer, value),
  };
}

export function comparisonView(note: Observation) {
  const altitude = Math.min(1400, Math.max(60, note.altitude));
  const angle = (note.heading * Math.PI) / 180;
  const distance = altitude / Math.tan((74 * Math.PI) / 180);
  return {
    x: clampEast(note.x - distance * Math.sin(angle)),
    y: clampNorth(note.y - distance * Math.cos(angle)),
    altitude,
    heading: note.heading,
    pitch: -74,
  };
}

// Coordinates, scene time and camera history stay local.
export async function summary({ name, source, value }: Observation) {
  const response = await fetch(asset("/atlas/intelligence-notices.txt"), {
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw Error("Data credits unavailable.");
  const credits = await response.text();
  if (!credits.startsWith("Atlas City Intelligence"))
    throw Error("Missing data credits.");
  return JSON.stringify(
    { version: 1, layer: name, source, value, credits },
    null,
    2,
  );
}
