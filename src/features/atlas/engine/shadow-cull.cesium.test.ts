import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { expect, it } from "vitest";

// shadow-cull.ts relies on these private parts. An upgrade that renames them
// would silently turn the culling off, so fail here instead.
it("still finds the shadow internals on the installed Cesium", () => {
  const require = createRequire(import.meta.url);
  const engine = createRequire(require.resolve("cesium/package.json"));
  const source = (file: string) =>
    readFileSync(engine.resolve("@cesium/engine/Source/Scene/" + file), "utf8");
  expect(source("Scene.js")).toContain("passes[j].commandList.push(command)");
  expect(source("ShadowMap.js")).toContain(
    "Cartesian4.unpack(splits, 1, shadowMap._cascadeSplits[1])",
  );
  expect(source("ShadowMap.js")).toContain("this._passes[i] = new ShadowPass");
  expect(source("Cesium3DTileset.js")).toContain("this._selectedTiles = []");
});
