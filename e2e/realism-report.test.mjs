import { test } from "node:test";
import assert from "node:assert/strict";
import { budget, validateTick } from "./realism-report.mjs";
const sample = {
  fps: 30,
  p95Ms: 33.4,
  calls: 320,
  triangles: 7000000,
  heapMiB: 219,
  glbP95ms: 99,
};
test("keeps missed frame, geometry and memory budgets distinct", () => {
  assert.deepEqual(budget(sample), []);
  assert.deepEqual(
    budget({ ...sample, fps: 29, p95Ms: 35, calls: 382, heapMiB: 260 }),
    ["fps", "p95Ms", "calls", "heapMiB"],
  );
  assert.throws(() => budget({ ...sample, triangles: null }));
});
test("rejects wrong camera sampling times and adaptive-resolution stills", () => {
  const frame = { tick: 64, elapsedMs: 3200, width: 1872, height: 1123 };
  validateTick(frame, 64);
  assert.throws(() => validateTick(frame, 63));
  assert.throws(() => validateTick({ ...frame, elapsedMs: 3220 }, 64));
  assert.throws(() => validateTick({ ...frame, width: 1007, height: 604 }, 64));
});
