import type { Cesium3DTileset, Scene } from "cesium";
import { describe, expect, it } from "vitest";
import { emptyCascades, shadowCull } from "./shadow-cull";

const fars = [20, 60, 180];
const half = Math.PI / 6;

describe("emptyCascades", () => {
  it("keeps everything at or below the ceiling", () => {
    expect(emptyCascades(fars, 0, -30, half)).toBe(0);
    expect(emptyCascades(fars, -5, -30, half)).toBe(0);
  });
  it("skips only the slices in front of the nearest visible surface", () => {
    // Looking straight down, the nearest depth is the clearance itself.
    expect(emptyCascades(fars, 19, -90, half)).toBe(0);
    expect(emptyCascades(fars, 100, -90, half)).toBe(2);
    expect(emptyCascades(fars, 500, -90, half)).toBe(3);
  });
  it("skips every slice when the whole view points above the ceiling", () => {
    expect(emptyCascades(fars, 1, 45, half)).toBe(3);
  });
});

describe("shadowCull", () => {
  const tile = { _header: { boundingVolume: { box: box(40, 10) } } };
  function box(z: number, halfZ: number) {
    return [0, 0, z, 1, 0, 0, 0, 1, 0, 0, 0, halfZ];
  }
  function setup(selected: unknown[]) {
    const passes = [0, 1, 2, 3].map(() => ({ commandList: [] as unknown[] }));
    const far = { x: 20, y: 60, z: 180, w: 540 };
    const scene = {
      shadowMap: { _passes: passes, _cascadeSplits: [{}, far] },
    } as unknown as Scene;
    const update = shadowCull(scene, [
      { _selectedTiles: selected } as unknown as Cesium3DTileset,
    ]);
    const cast = () =>
      passes.map((p) => {
        p.commandList.length = 0;
        p.commandList.push("tile");
        return p.commandList.length;
      });
    return { update, cast, far };
  }

  it("drops casters from the empty cascades only, and restores them", () => {
    const { update, cast } = setup([tile]);
    update(800, -90, half);
    expect(cast()).toEqual([0, 0, 0, 1]);
    update(50, -90, half);
    expect(cast()).toEqual([1, 1, 1, 1]);
  });
  it("reads the splits Cesium computes after the frame is set up", () => {
    const { update, cast, far } = setup([tile]);
    Object.assign(far, { x: 0, y: 0, z: 0 });
    update(800, -90, half);
    Object.assign(far, { x: 700, y: 900, z: 2000 });
    expect(cast()).toEqual([1, 1, 1, 1]);
  });
  it("keeps every caster when the height is withheld", () => {
    const { update, cast } = setup([tile]);
    update(-Infinity, -27, half);
    expect(cast()).toEqual([1, 1, 1, 1]);
  });
  it("culls nothing before any tile is selected", () => {
    const { update, cast } = setup([]);
    update(800, -90, half);
    expect(cast()).toEqual([1, 1, 1, 1]);
  });
});
