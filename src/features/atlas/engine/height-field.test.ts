import type { Accuracy } from "../accuracy";
import { gzipSync } from "node:zlib";
import { it, expect, vi, afterEach } from "vitest";
import { heightField } from "./height-field";
import type { District } from "../data";

const home: District = {
  buildings: [
    {
      height: 12.8,
      flag: "levels",
      id: "local",
      ring: [
        [0, 0],
        [20, 0],
        [20, 20],
      ],
    },
  ],
  water: [],
  trees: [],
  ground: [],
  roads: [],
  parks: [],
  places: [],
};
function setup(district = home) {
  const draw = {
    fillStyle: "",
    beginPath: vi.fn(),
    lineTo: vi.fn(),
    fill: vi.fn(),
    getImageData: () => ({ data: new Uint8ClampedArray(1024 * 1024 * 4) }),
  };
  vi.stubGlobal("document", {
    createElement: () => ({ getContext: () => draw }),
  });
  const controller = new AbortController();
  return {
    ...heightField(district, controller.signal),
    controller,
    publish: vi.fn(),
    fail: vi.fn(),
    draw,
  };
}
afterEach(() => vi.unstubAllGlobals());

it("rasterizes once across HSR bins, inspects source precision and clears on exit", async () => {
  const { update, inspect, draw, publish, fail } = setup();
  update(0, 0, true, publish, fail);
  await vi.waitFor(() => expect(publish).toHaveBeenCalledOnce());
  expect(publish).toHaveBeenCalledWith(expect.any(Uint8Array), -512, -512);
  expect(draw.fillStyle).toBe("rgb(13,85,0)");
  expect(draw.lineTo).toHaveBeenCalledWith(532, 532);
  expect(draw.fill).toHaveBeenCalledOnce();
  expect(inspect(19.5, 1)).toEqual({
    id: "local",
    height: 12.8,
    flag: "levels",
  });
  expect(inspect(780, 1)?.coverage).toMatch(/Outside/);
  expect(inspect(1, 19.5)).toBeUndefined();
  update(255, 0, true, publish, fail);
  update(500, 0, true, publish, fail);
  update(500, 0, false, publish, fail);
  await Promise.resolve();
  expect(publish).toHaveBeenCalledOnce();
  expect(inspect(19.5, 1)).toBeUndefined();
  expect(fail).not.toHaveBeenCalled();
});
it("streams one regional cell for nearby windows, dropping stale requests", async () => {
  const { update, inspect, publish, fail, controller, draw } = setup();
  const stats = { checked: 1, added: 0, updated: 0 };
  const accuracy: Accuracy = {
    sourceDate: "2026-12-16",
    osmDate: "2026-12-21",
    hsr: stats,
    cells: { "1_1": stats },
    origins: { "1_1": [[0, "source"]] },
    changes: {},
  };
  const fetch = vi.fn(
    async () =>
      new Response(
        new Uint8Array(
          gzipSync(
            JSON.stringify({
              buildings: [
                [
                  27,
                  [
                    [3000, 3000],
                    [3040, 3000],
                    [3040, 3040],
                  ],
                ],
              ],
              roads: [],
              water: [],
              trunks: [],
            }),
          ),
        ),
      ),
  );
  vi.stubGlobal("fetch", fetch);
  update(3000, 3000, true, publish, fail, accuracy);
  await vi.waitFor(() => expect(publish).toHaveBeenCalledOnce());
  expect(inspect(3020, 3001)).toMatchObject({ height: 27, flag: "source" });
  expect(draw.fillStyle).toBe("rgb(27,170,0)");
  update(3300, 3000, true, publish, fail, accuracy);
  await vi.waitFor(() => expect(publish).toHaveBeenCalledTimes(2));
  expect(fetch).toHaveBeenCalledOnce();
  update(5200, 3000, true, publish, fail, accuracy);
  controller.abort();
  expect(inspect(3020, 3001)).toBeUndefined();
  expect(fail).not.toHaveBeenCalled();
});
it("reports missing geometry without polling every frame", async () => {
  const { update, publish, fail } = setup();
  const fetch = vi.fn(async () => new Response(null, { status: 404 }));
  vi.stubGlobal("fetch", fetch);
  update(3000, 3000, true, publish, fail);
  await vi.waitFor(() => expect(fail).toHaveBeenCalledOnce());
  update(3001, 3000, true, publish, fail);
  expect(fetch).toHaveBeenCalledOnce();
  expect(publish).not.toHaveBeenCalled();
});
it("keeps the source index when shading a refreshed roof", async () => {
  const { update, inspect, publish, fail, draw } = setup();
  update(0, 0, true, publish, fail, {
    sourceDate: "2026-12-16",
    osmDate: "2026-12-20",
    hsr: { updated: 1, checked: 1, added: 0 },
    cells: {},
    changes: { hsr: [[0, "way/42", "levels"]] },
  });
  await vi.waitFor(() => expect(publish).toHaveBeenCalledOnce());
  expect(draw.fillStyle).toBe("rgb(13,255,0)");
  expect(inspect(19, 1)?.change).toEqual([0, "way/42", "levels"]);
});

it("gives satellite estimates their own colour distinct from mapped heights and guesses", async () => {
  const { update, inspect, draw, publish, fail } = setup({
    ...home,
    buildings: [{ ...home.buildings[0], flag: "satellite", height: 10.5 }],
  });
  update(0, 0, true, publish, fail);
  await vi.waitFor(() => expect(publish).toHaveBeenCalledOnce());
  expect(draw.fillStyle).toBe("rgb(11,128,0)");
  expect(inspect(19, 1)).toMatchObject({ height: 10.5, flag: "satellite" });
});
