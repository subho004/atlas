import { gzipSync } from "node:zlib";
import * as C from "cesium";
import { it, afterEach, expect, vi } from "vitest";
import { roofLayer } from "./roof-layer";
import type { District } from "../data";

function lots(offset: number) {
  return Array.from({ length: 16 }, (_, i) => {
    const x = offset + 5 + (i % 4) * 28,
      y = 5 + Math.floor(i / 4) * 28;
    const ring: [number, number][] = [
      [x, y],
      [x + 22, y],
      [x + 22, y + 21],
      [x, y + 21],
    ];
    return { ring, height: 12, id: String(i), flag: "inferred" };
  });
}
function setup() {
  const primitives = new C.PrimitiveCollection();
  const tiles = { tileVisible: new C.Event() } as C.Cesium3DTileset;
  const region = { tileVisible: new C.Event() } as C.Cesium3DTileset;
  const data: District = {
    ground: Array.from({ length: 129 }, () => Array<number>(129).fill(0)),
    buildings: lots(0),
    parks: [],
    places: [],
    trees: [],
    water: [],
    roads: [],
  };
  const layer = roofLayer(
    C,
    { primitives } as C.Scene,
    C.Matrix4.IDENTITY,
    data,
    tiles,
    region,
  );
  function draw(name: string, offset = 0, eco = false) {
    if (name)
      (offset ? region : tiles).tileVisible.raiseEvent({
        content: { url: "/atlas/" + name + ".glb?v=1" },
      } as C.Cesium3DTile);
    layer.update(64 + offset, 64, 60, eco, 0);
  }
  return { draw, primitives, tiles, region, layer };
}

afterEach(() => vi.unstubAllGlobals());
it("gates each HSR batch on its parent, reuses geometry and disposes on exit", () => {
  const { draw, primitives, tiles, region, layer } = setup();
  draw("4-4-detail");
  expect(primitives.length).toBe(0);
  draw("4-4");
  expect(primitives.length).toBe(1);
  const first = primitives.get(0);
  draw("4-4");
  expect(primitives.get(0)).toBe(first);
  draw("4-4", 0, true);
  expect(first.isDestroyed()).toBe(true);
  draw("");
  expect(primitives.length).toBe(0);
  draw("4-4");
  layer.destroy();
  expect(primitives.length).toBe(0);
  expect(
    tiles.tileVisible.numberOfListeners + region.tileVisible.numberOfListeners,
  ).toBe(0);
  primitives.destroy();
});

it("waits for the regional urban GLB for low rises and reuses the footprint cell", async () => {
  const buildings = lots(4096).map(({ height, ring }) => [height, ring]);
  const payload = new Uint8Array(
    gzipSync(JSON.stringify({ buildings, roads: [], water: [], trunks: [] })),
  );
  const fetch = vi.fn(async () => new Response(payload));
  vi.stubGlobal("fetch", fetch);
  const { draw, primitives, layer } = setup();
  draw("2_0", 4096);
  expect(primitives.length).toBe(0);
  await vi.waitFor(() => {
    draw("2_0-urban", 4096);
    expect(primitives.length).toBe(1);
  });
  draw("2_0", 4096);
  expect(primitives.length).toBe(0);
  draw("2_0-urban", 4096);
  expect(primitives.length).toBe(1);
  expect(fetch).toHaveBeenCalledTimes(1);
  layer.destroy();
  expect(primitives.length).toBe(0);
  primitives.destroy();
});
