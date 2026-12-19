import { expect, it } from "vitest";
import { createTelemetry } from "./telemetry";

it("uses nearest-rank p95 from only the latest reporting interval", () => {
  const stats = createTelemetry();
  for (let i = 20; i > 0; i--) stats.begin(i);
  expect(stats.report().p95).toBe(19);
  stats.begin(NaN);
  stats.begin(0);
  stats.begin(8);
  expect(stats.report().p95).toBe(8);
  expect(stats.report().p95).toBe(0);
});
it("counts unique visible content from one frame, excluding evicted tiles", () => {
  const stats = createTelemetry();
  const tile = { content: { trianglesLength: 100, texturesByteLength: 256 } };
  stats.begin(20);
  stats.visible(tile);
  stats.visible(tile);
  stats.visible({ content: { trianglesLength: 4, texturesByteLength: 512 } });
  expect(stats.report()).toEqual({
    p95: 20,
    tiles: 2,
    triangles: 104,
    textureBytes: 768,
  });
  stats.begin(11);
  expect(stats.report()).toEqual({
    p95: 11,
    tiles: 0,
    triangles: 0,
    textureBytes: 0,
  });
});
