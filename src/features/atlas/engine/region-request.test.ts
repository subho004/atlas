// @vitest-environment node
import { afterEach, expect, it, vi } from "vitest";
import { destinationLoader } from "./region-request";
import { interpolate } from "./navigation/pose";
afterEach(() => vi.unstubAllGlobals());
it("supersedes a distant destination and rejects invalid tile data", async () => {
  const loader = destinationLoader(),
    signal = new AbortController().signal;
  const fetch = vi
    .fn()
    .mockImplementationOnce(
      (_: string, { signal }: { signal: AbortSignal }) =>
        new Promise((_, reject) =>
          signal.addEventListener("abort", () => reject(signal.reason)),
        ),
    )
    .mockResolvedValueOnce(new Response("<html>"));
  vi.stubGlobal("fetch", fetch);
  const first = loader.prepare(12200, 1400, signal);
  await loader.prepare(0, 0, signal);
  await expect(first).rejects.toMatchObject({ name: "AbortError" });
  await expect(loader.prepare(-3000, 0, signal)).rejects.toThrow(
    /Invalid terrain/,
  );
  await expect(loader.prepare(50000, 0, signal)).rejects.toThrow(RangeError);
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(fetch.mock.calls[1][0]).toBe("/atlas/regions/-2_0.glb");
});
it("flies over long routes and reaches the original target altitude", () => {
  const start = { x: 0, y: 0, heading: 0, pitch: -30, altitude: 270 };
  const pose = { ...start };
  const flight = { start, target: { ...start, x: 16000 }, progress: 0 };
  expect(interpolate(pose, flight, 1.9)).toBe(false);
  expect(pose.altitude).toBeGreaterThan(1000);
  expect(interpolate(pose, flight, 2)).toBe(true);
  expect(pose).toEqual(flight.target);
});
