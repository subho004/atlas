import { asset } from "@/lib/assets";
import { z } from "zod";
import { cellKey, inDistrict } from "./coverage";
import { contains } from "./engine/street-detail-sites";
import { nearest } from "./engine/navigation/landing";

const count = z.int().nonnegative();
const origin = z.enum(["prior", "levels", "source"]);
const heights = z.object({
  prior: count,
  levels: count,
  source: count,
  satellite: count.optional(),
});
const totals = z.object({
  updated: count,
  added: count,
  checked: count,
  satellite: count.optional(),
});
const changeFields = [
  count,
  z.string().regex(/^(way|relation)\/[1-9]\d*$/),
  z.enum(["height", "levels", "footprint"]),
] as const;
const change = z.tuple(changeFields).or(z.tuple([...changeFields, origin]));
export function heightLabel(flag?: string) {
  if (flag === "satellite") return "2023 satellite estimate";
  if (flag === "source") return "source height";
  if (flag === "levels") return "estimated from floors";
  if (flag === "prior") return "inferred height";
  return "height source unknown";
}
const schema = z.object({
  sourceDate: z.iso.date(),
  osmDate: z.iso.date(),
  hsr: totals,
  satelliteMasks: z.record(z.string(), z.string()).optional(),
  origins: z
    .record(z.string(), z.array(z.tuple([count, z.enum(["levels", "source"])])))
    .optional(),
  cells: z.record(z.string(), totals),
  changes: z.record(z.string(), z.array(change)),
});
export type Accuracy = z.infer<typeof schema>;
export type Change = z.infer<typeof change>;
export function accuracyKey(x: number, y: number) {
  return inDistrict(x, y) ? "hsr" : cellKey(x, y);
}
const coverage = z.record(z.string(), z.object({ heights }));
export async function loadTotals(signal: AbortSignal) {
  const response = await fetch(asset("/atlas/regions/coverage.json"), {
    signal,
  });
  if (!response.ok) throw Error("No totals");
  return coverage.parse(await response.json());
}
let pending: Promise<Accuracy> | undefined;
export function loadAccuracy() {
  pending ??= fetch(asset("/atlas/accuracy.json"), {
    signal: AbortSignal.timeout(12000),
  })
    .then(async (response) => {
      if (!response.ok) throw Error("No accuracy data");
      return schema.parse(await response.json());
    })
    .finally(() => {
      pending = undefined;
    });
  return pending;
}
export function heightOrigin(flag?: string, edit?: Change) {
  if (edit?.[2] === "height") return "source";
  if (edit?.[2] === "levels") return "levels";
  return edit?.[3] ?? flag;
}

// Decode only a requested tile. A corrupt bitset cannot establish provenance.
function satelliteBits(accuracy: Accuracy | undefined, key: string) {
  const encoded = accuracy?.satelliteMasks?.[key];
  const totals = accuracy?.cells[key];
  if (!encoded || !totals) return "";
  try {
    const bytes = atob(encoded);
    const count = totals.checked + totals.added;
    if (bytes.length !== Math.ceil(count / 8)) return "";
    if (count % 8 && bytes.charCodeAt(bytes.length - 1) >> (count % 8))
      return "";
    let flagged = 0;
    for (let i = 0; i < bytes.length; i++) {
      let bits = bytes.charCodeAt(i);
      while (bits) {
        bits &= bits - 1;
        flagged++;
      }
    }
    return flagged === totals.satellite ? bytes : "";
  } catch {
    return "";
  }
}

// The compiler validates every original ring and omits all-prior tiles from
// the sparse index. Use indices before any display filtering or height sort.
export function roofEvidence(accuracy: Accuracy | undefined, key: string) {
  const changes = new Map(accuracy?.changes[key]?.map((c) => [c[0], c]));
  const origins = new Map(accuracy?.origins?.[key]);
  const bits = satelliteBits(accuracy, key);
  const checked = accuracy?.origins ? (accuracy.cells[key]?.checked ?? 0) : 0;
  return (index: number, original?: string) => {
    const change = changes.get(index);
    const flag = heightOrigin(
      original ?? origins.get(index) ?? (index < checked ? "prior" : undefined),
      change,
    );
    if (flag === "prior" && bits.charCodeAt(index >> 3) & (1 << (index % 8)))
      return { change, flag: "satellite" };
    return { change, flag };
  };
}

export type Roof = {
  ring: number[][];
  height: number;
  flag?: string;
  id?: string;
};
export function locateRoof(buildings: Roof[], x: number, y: number) {
  let distance = Infinity,
    index = -1;
  const point = { x: 0, y: 0 };
  for (const [i, b] of buildings.entries()) {
    if (contains(b.ring, x, y)) {
      if (index < 0 || b.height > buildings[index].height) index = i;
    } else if (index < 0) {
      for (let j = 0, k = b.ring.length - 1; j < b.ring.length; k = j++) {
        nearest(x, y, b.ring[j], b.ring[k], point);
        distance = Math.min(distance, (point.x - x) ** 2 + (point.y - y) ** 2);
      }
    }
  }
  if (index < 0) return { distance: Math.sqrt(distance) };
  const { height, id, flag } = buildings[index];
  return { index, height, id, flag };
}
