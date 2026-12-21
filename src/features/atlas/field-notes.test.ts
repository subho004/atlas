import { afterEach, expect, it, vi } from "vitest";
import {
  capacity,
  comparisonView,
  readNotes,
  recordSample,
  summary,
  writeNotes,
} from "./field-notes";
import { count, cell } from "./intelligence";
import { inCoverage } from "./coverage";

const grid = {
  land: new Uint8Array(count * 6),
  map: new Uint8Array(count * 8),
  cover: new Uint8Array(count),
  population: new Uint16Array(count).fill(4807),
};
const whitefield = {
  x: 13178.01,
  y: 9036.34,
  anchor: "Whitefield",
  heading: -10,
  altitude: 480,
  now: Date.parse("2026-12-20T08:34:01+05:30"),
};
const note = recordSample(grid, 9, whitefield);
const empty = { items: [], snapshot: null };
const key = "atlas.field-notes.v1";
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  localStorage.removeItem(key);
});

it("retains a dated scene and map snapshot while omitting private details from exported metadata", async () => {
  expect(readNotes()).toEqual(empty);
  writeNotes(empty, [note]);
  expect(readNotes()?.items[0]).toEqual({
    ...note,
    heading: 350,
    scene: "2026-12-20T08:34",
    value: "48,070 people/km²",
  });
  const credits = "Atlas City Intelligence · test";
  vi.stubGlobal("fetch", async () => new Response(credits));
  expect(JSON.parse(await summary(note))).toEqual({
    version: 1,
    credits,
    layer: "Population density",
    source: "WorldPop / CIESIN · 22 Jun 2020 · estimate",
    value: "48,070 people/km²",
  });
});

it("refuses to export readings without the accompanying data notices", async () => {
  vi.stubGlobal(
    "fetch",
    async () => new Response("<html>notices missing</html>"),
  );
  await expect(summary(note)).rejects.toThrow("Missing data credits");
});

it("does not save missing data as zero or accept damaged, duplicate or oversize records", () => {
  const population = new Uint16Array(count);
  population[cell(whitefield.x, whitefield.y)] = 65535;
  expect(() => recordSample({ ...grid, population }, 9, whitefield)).toThrow(
    "with data",
  );
  expect(() => writeNotes(empty, [note, { ...note, x: note.x + 1 }])).toThrow(
    "once per cell",
  );
  expect(() => writeNotes(empty, Array(capacity + 1).fill(note))).toThrow(
    "Notebook full",
  );
  for (const bad of [
    "{",
    JSON.stringify([{ ...note, x: Number.MAX_VALUE }]),
    JSON.stringify([{ ...note, extra: true }]),
    " ".repeat(20000),
  ]) {
    localStorage.setItem(key, bad);
    expect(readNotes()).toBeUndefined();
    expect(localStorage.getItem(key)).toBe(bad);
  }
});

it("preserves storage on stale and quota-limited writes", () => {
  const book = writeNotes(empty, [note]);
  expect(() => writeNotes(empty, [])).toThrow("another tab");
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw Error("quota");
  });
  expect(() => writeNotes(book, [])).toThrow("Could not save");
  expect(readNotes()).toEqual(book);
});

it("centres a comparison view at the saved heading, bounds altitude and keeps edge cameras inside coverage", () => {
  const view = comparisonView(note);
  expect(view.altitude).toBe(480);
  expect(view.heading).toBe(350);
  expect(Math.hypot(note.x - view.x, note.y - view.y)).toBeCloseTo(
    480 / Math.tan((74 * Math.PI) / 180),
  );
  const edge = comparisonView({ ...note, x: 32767, y: -24576, altitude: 12 });
  expect(inCoverage(edge.x, edge.y)).toBe(true);
  expect(edge.altitude).toBe(60);
});
