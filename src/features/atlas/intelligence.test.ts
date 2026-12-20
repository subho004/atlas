import { gunzipSync } from "node:zlib";
import { readFileSync } from "node:fs";
import { expect, it, vi } from "vitest";
import { cell, compare, count, reading, loadGrid, band } from "./intelligence";
const map = gunzipSync(readFileSync("public/atlas/intelligence.bin"));
const data = {
  land: gunzipSync(readFileSync("public/atlas/land.bin")),
  map,
  cover: new Uint8Array(count),
  population: new Uint16Array(count),
};
it("locates shipped cells in ENU without wrapping edge samples", () => {
  expect(data.land.length).toBe(count * 6);
  expect(reading(data, cell(-3586, 6679), 16)).toBe(1);
  expect(reading(data, cell(-3586, 6679), 12)).toBe(16);
  expect(map.length).toBe(count * 8);
  expect(cell(-32768, -24576)).toBe(0);
  expect(cell(32768, 0)).toBe(-1);
  expect(compare(data, 32760, 0, 0)).toBeUndefined();
  expect(reading(data, cell(-3586, 6679), 6)).toBe(1);
  expect(reading(data, cell(-4522, 22005), 3)).toBe(100);
  expect(reading(data, cell(-275, -139), 0)).toBe(14);
});
it("compares shares, counts and highest road class in equal windows", () => {
  expect(compare(data, 1773, -819, 10)).toBe(1);
  expect(compare(data, -275, -139, 1)).toBe(3);
  const uniform = { ...data, cover: new Uint8Array(count).fill(31) };
  expect(compare(uniform, 0, 0, 8)).toBe(31);
  expect([0, 1, 10, 30].map((n) => band(0, n))).toEqual([0, 1, 2, 3]);
});
it("decodes map, land use and environmental samples from the published streams", async () => {
  vi.stubGlobal(
    "fetch",
    async (path: string) =>
      new Response(new Uint8Array(readFileSync("public" + path))),
  );
  try {
    const result = await loadGrid(new AbortController().signal);
    const station = cell(-3586, 6679);
    expect(
      [0, 6, 8, 9, 12, 16].map((layer) => reading(result, station, layer)),
    ).toEqual([12, 1, 4, 48070, 16, 1]);
  } finally {
    vi.unstubAllGlobals();
  }
});
