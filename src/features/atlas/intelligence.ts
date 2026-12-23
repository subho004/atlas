import { asset } from "@/lib/assets";
import type { Accuracy, Change } from "./accuracy";
import { create } from "zustand";
import { cityBounds } from "./coverage";
import { yards } from "./construction";

const release = {
  provider: "Overture",
  date: "16 Dec 2026",
  scope: "Bengaluru release",
};
const places = {
  provider: "Overture Places",
  date: "16 Dec 2026",
  scope: "indexed POIs",
};
export const layers = [
  [
    "Building density",
    "parts",
    10,
    30,
    {
      ...release,
      provider: "Overture + OpenStreetMap",
      date: "16–21 Dec 2026",
    },
    "Mapped · mixed confidence. Counts footprint centres. Tile edges can split buildings.",
    "mapped",
  ],
  [
    "Road hierarchy",
    "class",
    2,
    3,
    release,
    "Mixed confidence · highest road class per cell. HSR uses width estimates.",
    "inferred in HSR",
  ],
  [
    "Mapped green space",
    "%",
    25,
    65,
    release,
    "Mapped park and green polygons · partial. May include water.",
    "partial",
  ],
  [
    "Lakes & water",
    "%",
    25,
    65,
    release,
    "Mapped surface share · partial. Water level and seasonal extent unknown.",
    "partial",
  ],
  [
    "Public amenities",
    "POIs",
    2,
    5,
    places,
    "Partial · education, health and civic listings include private providers.",
    "partial",
  ],
  [
    "Commercial listings",
    "POIs",
    4,
    15,
    places,
    "Partial · mapped commercial listings, not sales or opening status.",
    "partial",
  ],
  [
    "Metro stations",
    "stations",
    2,
    3,
    { provider: "OSM via Vonter", date: "4 Dec 2026", scope: "83 stations" },
    "Mapped subset · Purple, Green and Yellow. No service status.",
    "subset",
  ],
  [
    "Bus stops",
    "stops",
    2,
    3,
    places,
    "Low confidence · name-filtered stop pins, not verified service.",
    "low confidence",
  ],
  [
    "Tree cover",
    "%",
    25,
    65,
    { provider: "ESA WorldCover", date: "2021", scope: "citywide" },
    "Estimated tree class share from 10 m imagery. Historical, mixed confidence.",
    "estimate",
  ],
  [
    "Population density",
    "people/km²",
    5000,
    15000,
    { provider: "WorldPop / CIESIN", date: "22 Jun 2020", scope: "India" },
    "Model estimate · roughly 1 km source cells. Local uncertainty unknown.",
    "estimate",
  ],
  [
    "Construction demos",
    "demos",
    2,
    3,
    { provider: "Atlas", date: "20 Dec 2026", scope: "two HSR sites" },
    "Fictional · demonstration sites only. No verified project locations.",
    "fictional",
  ],
  ...[
    "Residential land",
    "Commercial & retail land",
    "Industrial land",
    "Agricultural land",
    "Mapped construction",
  ].map(
    (name, i) =>
      [
        name,
        "%",
        25,
        65,
        release,
        i === 4
          ? "Partial · land tagged construction. Project identity and present status unknown."
          : "Partial · mapped land use share. Classes may overlap. No zoning information.",
        "partial",
      ] as const,
  ),
  [
    "Metro corridors",
    "cells",
    2,
    3,
    { provider: "OSM via Vonter", date: "4 Dec 2026", scope: "three lines" },
    "Mapped route cells · schematic coverage only. Track position, elevation and service unverified.",
    "schematic",
  ],
] as const;
export function provenance(layer: number) {
  const [, , , , source, , confidence] = layers[layer];
  return [source.provider, source.date, confidence].join(" · ");
}
export type Grid = {
  land: Uint8Array;
  map: Uint8Array;
  cover: Uint8Array;
  population: Uint16Array;
};
export const columns = 512,
  rows = 576,
  count = columns * rows;
export function cell(x: number, y: number) {
  const i = Math.floor((x - cityBounds.west) / 128),
    j = Math.floor((y - cityBounds.south) / 128);
  return i < 0 || i >= columns || j < 0 || j >= rows ? -1 : i + j * columns;
}
const demo = new Set(yards.map((s) => cell(s.x, s.y + 17)));
export function reading(g: Grid, index: number, layer: number) {
  if (index < 0 || index >= count) return undefined;
  if (layer >= 11) return g.land[index * 6 + layer - 11];
  if (layer === 10) return Number(demo.has(index));
  if (layer === 9)
    return g.population[index] === 65535 ? undefined : g.population[index] * 10;
  if (layer === 8) return g.cover[index];
  return g.map[index * 8 + layer];
}
export function describe(layer: number, n?: number) {
  if (n === undefined) return "No coverage";
  if (!n && layer !== 8 && layer !== 9) return "None mapped";
  if (layer === 1) return ["", "Local / other", "Collector", "Arterial"][n];
  return n.toLocaleString("en-IN") + " " + layers[layer][1];
}
export function isMean(layer: number) {
  return layers[layer][1] === "%" || layer === 9;
}
export function compare(g: Grid, x: number, y: number, layer: number) {
  // Snap an equal-area sample to the nearest grid intersection.
  let total = 0;
  for (let i = -3.5; i < 4; i++)
    for (let j = -3.5; j < 4; j++) {
      const n = reading(
        g,
        cell((Math.round(x / 128) + i) * 128, (Math.round(y / 128) + j) * 128),
        layer,
      );
      if (n === undefined) return undefined;
      total = layer === 1 ? Math.max(n, total) : total + n;
    }
  return isMean(layer) ? Math.round(total / 64) : total;
}
async function bytes(url: string, length: number, signal: AbortSignal) {
  const response = await fetch(asset("/atlas/") + url + ".bin", { signal });
  if (!response.ok || !response.body) throw Error("Layer unavailable");
  const raw = await new Response(
    response.body.pipeThrough(new DecompressionStream("gzip")),
  ).arrayBuffer();
  if (raw.byteLength !== length) throw Error("Invalid grid");
  return raw;
}
export async function loadGrid(signal: AbortSignal) {
  const [land, base, environment] = await Promise.all([
    bytes("land", count * 6, signal),
    bytes("intelligence", count * 8, signal),
    bytes("indicators", count * 3, signal),
  ]);
  return {
    land: new Uint8Array(land),
    map: new Uint8Array(base),
    cover: new Uint8Array(environment, 0, count),
    population: new Uint16Array(environment, count, count),
  };
}
type Probe = {
  x: number;
  y: number;
  height?: number;
  coverage?: string;
  flag?: string;
  change?: Change;
  id?: string;
};
type State = {
  pair: string[];
  fold: boolean;
  active: boolean;
  grid?: Grid;
  error?: string;
  layer: number;
  heights: boolean;
  accuracy?: Accuracy;
  showAccuracy?: boolean;
  traffic: boolean;
  opacity: number;
  minimum: number;
  probe?: Probe;
  vehicles?: number;
  heightError?: boolean;
  retry: number;
};
export const useIntel = create<State>(() => ({
  pair: ["HSR Layout", "Whitefield"],
  fold: false,
  active: false,
  layer: 0,
  heights: false,
  traffic: false,
  opacity: 68,
  minimum: 1,
  retry: 0,
}));
export const intel = useIntel.setState;
export function bandCount(layer: number) {
  return layer === 7 ? 2 : layer === 6 || layer === 10 || layer === 16 ? 1 : 3;
}
export function band(layer: number, value: number) {
  return value >= layers[layer][3]
    ? 3
    : value >= layers[layer][2]
      ? 2
      : value
        ? 1
        : 0;
}
