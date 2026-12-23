import { describe, expect, it, vi } from "vitest";
import { governor } from "./quality";
import { tuner } from "./tuning";

const MiB = 1048576;

// Records every assignment, so an unchanged value being written again shows.
function layer() {
  const writes: [string, number][] = [];
  const target = { maximumScreenSpaceError: 12, cacheBytes: 0 };
  const proxy = new Proxy(target, {
    set(object, key, value) {
      writes.push([String(key), value as number]);
      return Reflect.set(object, key, value);
    },
  });
  return { proxy, writes };
}

function setup({ start = 1, mobile = false } = {}) {
  const sample = vi.fn(governor(mobile, start));
  const tiles = layer(),
    region = layer();
  const tuning = tuner(sample, tiles.proxy, region.proxy, 12);
  const update = (values: Partial<Parameters<typeof tuning.update>[0]> = {}) =>
    tuning.update({
      initialized: true,
      preference: "Auto",
      fps: 45,
      p95: 30,
      narrow: mobile,
      x: 0,
      y: 0,
      ...values,
    });
  return { sample, tiles, region, tuning, update };
}

describe("governor gating", () => {
  it("samples once at creation and writes nothing yet", () => {
    const { sample, tiles, region } = setup();
    expect(sample.mock.calls).toEqual([[40, "Auto"]]);
    expect([...tiles.writes, ...region.writes]).toEqual([]);
  });

  it("ignores Auto frame rates while the scene is still loading", () => {
    const { sample, tuning, update } = setup();
    update({ initialized: false, fps: 5, p95: 200 });
    expect(sample).toHaveBeenCalledTimes(1);
    expect(tuning.quality.error).toBe(12);
  });

  it("samples finished frames", () => {
    const { sample, tuning, update } = setup();
    update({ fps: 5, p95: 200, narrow: true });
    expect(sample).toHaveBeenLastCalledWith(5, "Auto", 200, true);
    expect(tuning.quality.error).toBe(18);
  });

  it.each([
    ["High", 8],
    ["Eco", 18],
  ])("applies %s while still loading", (preference, error) => {
    const { tiles, region, tuning, update } = setup();
    update({ initialized: false, preference });
    expect(tuning.quality.error).toBe(error);
    expect(tiles.proxy.maximumScreenSpaceError).toBe(error);
    expect(region.proxy.maximumScreenSpaceError).toBe(error);
  });
});

describe("tileset writes", () => {
  const errors = (writes: [string, number][]) =>
    writes.filter(([key]) => key === "maximumScreenSpaceError");
  const caches = (writes: [string, number][]) =>
    writes.filter(([key]) => key === "cacheBytes");

  it("writes a starting tier that differs from the tileset default", () => {
    const { tiles, update } = setup({ start: 0 });
    update({ initialized: false });
    expect(errors(tiles.writes)).toEqual([["maximumScreenSpaceError", 18]]);
  });

  it("writes the screen space error only when it changes", () => {
    const { tiles, region, update } = setup();
    update();
    update();
    expect(errors(tiles.writes)).toEqual([]);
    update({ preference: "High" });
    update({ preference: "High" });
    expect(errors(tiles.writes)).toEqual([["maximumScreenSpaceError", 8]]);
    expect(errors(region.writes)).toEqual([["maximumScreenSpaceError", 8]]);
  });

  it("writes cache sizes once until the split or budget changes", () => {
    const { tiles, region, update } = setup();
    update();
    update({ x: 100 });
    expect(caches(tiles.writes)).toHaveLength(1);
    expect(caches(region.writes)).toHaveLength(1);
    update({ x: 2000 });
    expect(caches(tiles.writes)).toHaveLength(2);
    update({ x: 2000, narrow: true });
    expect(tiles.proxy.cacheBytes + region.proxy.cacheBytes).toBe(96 * MiB);
    expect(caches(tiles.writes)).toHaveLength(3);
  });

  it.each([
    [0, 0, 0.85],
    [2000, 0, 0.5],
    [0, -2000, 0.5],
    [1950, 0, 0.55],
    [1960, 0, 0.5],
    [9000, 9000, 0.15],
  ])("gives central tiles their share at %d, %d", (x, y, share) => {
    const { tiles, region, update } = setup();
    update({ x, y });
    const bytes = Math.round(192 * MiB * share);
    expect(tiles.proxy.cacheBytes).toBe(bytes);
    expect(region.proxy.cacheBytes).toBe(192 * MiB - bytes);
  });
});
