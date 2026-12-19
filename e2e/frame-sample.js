// Executed only by agent-browser. Count actual WebGL submissions, including
// shadow, offscreen and post passes. Always restore the original functions.
(async () => {
  const gl = WebGL2RenderingContext.prototype;
  const methods = [
    "drawElements",
    "drawArrays",
    "drawElementsInstanced",
    "drawArraysInstanced",
  ];
  const originals = new Map();
  let calls = 0,
    triangles = 0,
    last = 0;
  const samples = [];
  try {
    for (const method of methods) {
      const original = gl[method];
      originals.set(method, original);
      gl[method] = function (...args) {
        calls++;
        const count = args[method.includes("Elements") ? 1 : 2];
        const instances = method.endsWith("Instanced") ? args.at(-1) : 1;
        if (args[0] === this.TRIANGLES) triangles += (count * instances) / 3;
        return original.apply(this, args);
      };
    }
    const start = performance.now();
    await new Promise((resolve) => {
      function sample(t) {
        if (calls) {
          if (last) samples.push([t - last, calls, triangles]);
          last = t;
          calls = triangles = 0;
        }
        if (t - start < 3500) requestAnimationFrame(sample);
        else resolve();
      }
      requestAnimationFrame(sample);
    });
  } finally {
    for (const [method, original] of originals) gl[method] = original;
  }
  const resources = performance.getEntriesByType("resource");
  const tiles = resources.filter((e) => e.name.endsWith(".glb"));
  function pct(values, p = 0.5) {
    return (
      Math.round(
        10 * values.sort((a, b) => a - b)[Math.floor(p * values.length)],
      ) / 10
    );
  }
  if (samples.length < 2) throw Error("Insufficient WebGL submissions");
  return {
    frames: samples.length,
    fps: Math.round(
      (samples.length * 1000) / samples.reduce((s, a) => s + a[0], 0),
    ),
    medianMs: pct(samples.map((a) => a[0])),
    p95Ms: pct(
      samples.map((a) => a[0]),
      0.95,
    ),
    calls: pct(samples.map((a) => a[1])),
    triangles: pct(samples.map((a) => a[2])),
    heapMiB: Math.round(performance.memory?.usedJSHeapSize / 1048576),
    transferMiB:
      Math.round(resources.reduce((s, r) => s + r.transferSize, 0) / 104857.6) /
      10,
    glbRequests: tiles.length,
    glbP95ms: pct(
      tiles.map((e) => e.duration),
      0.95,
    ),
    failed: resources.filter((e) => e.responseStatus >= 400).map((e) => e.name),
  };
})();
