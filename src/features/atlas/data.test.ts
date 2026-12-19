import { afterEach, expect, it, vi } from "vitest";
import { district, loadDistrict } from "./data";

const block = [
  [0, 0],
  [1, 0],
  [1, 2],
];
const city = {
  buildings: [{ ring: block, height: 5, id: "1", flag: "source" }],
  roads: [{ line: block, name: "Cross", width: 4 }],
  parks: [],
  water: [block],
  trees: [],
  places: [],
  ground: Array.from({ length: 129 }, () => Array<number>(129).fill(0)),
};

afterEach(() => vi.unstubAllGlobals());

function serve(fixture: unknown) {
  const responses = new Map<string, unknown>([
    ["/atlas/data.json", city],
    ["/atlas/tiles/trees.json", [[1, 1]]],
    ["/atlas/tiles/poles.json", [[2, 2]]],
    ["/atlas/tiles/fixtures.json", [fixture]],
  ]);
  vi.stubGlobal("fetch", async (url: string) => ({
    ok: true,
    json: async () => responses.get(url),
    arrayBuffer: async () => new ArrayBuffer(2),
  }));
  return loadDistrict(new AbortController().signal);
}

it("keeps each validated coordinate and fixture tuple once", async () => {
  const fixture = [1, 2, -3, 1, 0.5, 1.5];
  const data = await serve(fixture);
  expect(data.buildings[0].ring[0]).toBe(block[0]);
  expect(data.roads[0].line[1]).toBe(block[1]);
  expect(data.fixtures[0]).toBe(fixture);
});

it("rejects malformed coordinates, including in dense geometry", () => {
  for (const point of [
    [1],
    [0, 2, 0],
    ["1", 2],
    [2, Infinity],
    [NaN, 0],
    null,
  ]) {
    expect(
      district.safeParse({ ...city, water: [[...block, point]] }).success,
    ).toBe(false);
  }
});

it("rejects missing, degenerate or non-finite fixture dimensions", async () => {
  for (const fixture of [
    [1, 2, 3, 4, 1],
    [1, 2, 0, 0, 1, 1],
    [1, 2, 1, 1, -1, 1],
    [1, 2, 1, 1, 1, 0],
    [1, Infinity, 1, 1, 1, 1],
    [1, 2, "1", 1, 1, 1],
  ]) {
    await expect(serve(fixture)).rejects.toThrow();
  }
});
