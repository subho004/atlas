import { it, expect, vi } from "vitest";
import { createDial, initialDial } from "./fm-dial";
import { markets, manual, nearest, nextFrequency } from "./fm-guide";
import type { Personal } from "./catalogue";

function create() {
  let state = initialDial;
  const play = vi.fn<(item: Personal) => void>();
  let attached = false;
  const dial = createDial(
    () => state,
    (next) => {
      state = next;
    },
    () => attached,
    play,
  );
  return {
    dial,
    play,
    read: () => state,
    attach: () => {
      attached = true;
    },
  };
}
it("matches HSR locally and leaves unsupported regions on manual tuning", () => {
  expect(nearest(12.915, 77.64).city).toBe("Bengaluru");
  expect(nearest(12.915, 77.64).stations[91900]).toBe("Indigo");
  expect(nearest(13.08, 80.27).stations[93500]).toBe("Suryan FM");
  expect(nearest(51, -1)).toBe(manual);
  expect(nextFrequency(108000, 1, [])).toBe(87500);
  expect(nextFrequency(87500, -1, [])).toBe(108000);
  for (const m of markets) {
    expect(nearest(m.lat, m.lon)).toBe(m);
    for (const key of Object.keys(m.stations))
      expect(+key >= 87500 && +key <= 108000 && +key % 100 === 0).toBe(true);
  }
});
it("browses silently, wraps and only retunes an attached receiver", () => {
  const { dial, play, read, attach } = create();
  dial.select(108000);
  dial.step(1);
  expect(read().khz).toBe(90400);
  dial.step(-1);
  expect(read().khz).toBe(104000);
  expect(play).not.toHaveBeenCalled();
  dial.connect();
  attach();
  dial.select(101300);
  expect(play).toHaveBeenLastCalledWith({
    provider: "fm",
    khz: 101300,
    title: "101.3 FM",
  });
  dial.select(108100);
  dial.select(100150);
  expect(play).toHaveBeenCalledTimes(2);
});
it("keeps personal streams scoped to city and frequency, with no automatic play on sync", () => {
  const { dial, play, read } = create();
  expect(dial.assign("https://localhost/test")).toContain("HTTPS");
  dial.assign("https://example.org/channel1");
  dial.select(92200);
  dial.assign("https://example.org/channel2");
  dial.step(1, true);
  expect(play).toHaveBeenLastCalledWith(
    expect.objectContaining({
      provider: "custom",
      url: "https://example.org/channel1",
    }),
  );
  dial.select(91900, markets[1]);
  expect(read().mapped).toEqual([]);
  dial.playMapped();
  dial.select(91900, markets[0]);
  expect(play).toHaveBeenCalledTimes(3);
  dial.forget();
  expect(read().mapped).toEqual([92200]);
  dial.clear();
  dial.playMapped(92200);
  expect(play).toHaveBeenCalledTimes(3);
});
