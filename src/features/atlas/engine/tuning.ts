import type { governor } from "./quality";

type Layer = { maximumScreenSpaceError: number; cacheBytes: number };
type Window = {
  initialized: boolean;
  preference: string;
  fps: number;
  p95: number;
  narrow: boolean;
  x: number;
  y: number;
};

/** Turns each finished frame-rate window into tileset settings. */
export function tuner(
  sample: ReturnType<typeof governor>,
  tiles: Layer,
  region: Layer,
  error: number,
) {
  let quality = sample(40, "Auto"),
    target = error,
    budget = 0;
  return {
    get quality() {
      return quality;
    },
    update({ initialized, preference, fps, p95, narrow, x, y }: Window) {
      // Loading stalls say nothing about how the finished scene will run.
      // A chosen High or Eco preference still applies straight away.
      if (initialized || preference !== "Auto")
        quality = sample(fps, preference, p95, narrow);
      // Writing either setting also resets the error Cesium raised to stay
      // within its memory limit, so only write real changes.
      if (quality.error !== target)
        tiles.maximumScreenSpaceError =
          region.maximumScreenSpaceError =
          target =
            quality.error;
      const share =
        Math.round(
          20 *
            Math.max(
              0.15,
              Math.min(
                0.85,
                (3000 - Math.max(Math.abs(x), Math.abs(y))) / 2000,
              ),
            ),
        ) / 20;
      const bytes = Math.round(quality.bytes * share);
      if (bytes + quality.bytes !== budget) {
        budget = bytes + quality.bytes;
        tiles.cacheBytes = bytes;
        region.cacheBytes = quality.bytes - bytes;
      }
    },
  };
}
