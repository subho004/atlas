import type { Cesium3DTileContent } from "cesium";

type VisibleTile = {
  content: Pick<Cesium3DTileContent, "trianglesLength" | "texturesByteLength">;
};

export type Telemetry = {
  p95: number;
  tiles: number;
  triangles: number;
  textureBytes: number;
};

export function createTelemetry() {
  const samples: number[] = [];
  const frame = new Set<VisibleTile>();

  function begin(elapsed: number) {
    frame.clear();
    if (Number.isFinite(elapsed) && elapsed > 0) samples.push(elapsed);
  }

  function visible(tile: VisibleTile) {
    frame.add(tile);
  }

  function report(): Telemetry {
    samples.sort((a, b) => a - b);
    const p95 = samples[Math.ceil(samples.length * 0.95) - 1] ?? 0;
    samples.length = 0;
    let triangles = 0,
      textureBytes = 0;
    for (const { content } of frame) {
      triangles += content.trianglesLength;
      textureBytes += content.texturesByteLength;
    }
    return { p95, tiles: frame.size, triangles, textureBytes };
  }
  return { begin, visible, report };
}
