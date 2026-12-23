import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { expect, it } from "vitest";

// The wrapper exists for one upstream loop. When an upgrade removes it, this
// fails and joints.ts can be deleted.
it("still needs the fix on the installed Cesium", () => {
  const require = createRequire(import.meta.url);
  const cesium = require.resolve("cesium/package.json");
  const engine = createRequire(cesium).resolve(
    "@cesium/engine/Source/Scene/Model/ModelSceneGraph.js",
  );
  const source = readFileSync(engine, "utf8");
  const update = source.slice(
    source.indexOf("ModelSceneGraph.prototype.update = function"),
    source.indexOf("ModelSceneGraph.prototype.updateModelMatrix"),
  );
  expect(update).toMatch(
    /for \(i = 0; i < this\._runtimeNodes\.length[\s\S]*this\.updateJointMatrices\(\);[\s\S]*runtimePrimitives/,
  );
});
