// Run inside the production page via agent-browser. Sample render submissions,
// including the first frame after the input, without touching game state.
(async () => {
  const button = (label) => {
    const el = [...document.querySelectorAll("button")].find(
      (b) => b.innerText.trim() === label && !b.disabled,
    );
    if (!el) throw Error("Unavailable control: " + label);
    el.click();
  };
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const gl = WebGL2RenderingContext.prototype;
  const originals = new Map();
  const results = [];
  let calls = 0;
  try {
    for (const key of [
      "drawArrays",
      "drawElements",
      "drawArraysInstanced",
      "drawElementsInstanced",
    ]) {
      const fn = gl[key];
      originals.set(key, fn);
      gl[key] = function (...args) {
        calls++;
        return fn.apply(this, args);
      };
    }
    for (const phase of ["cold", "warm"]) {
      if (phase === "warm") {
        button("Fly");
        await wait(1800);
      }
      performance.clearResourceTimings();
      const start = performance.now();
      let last = start,
        grounded = 0;
      const times = [];
      calls = 0;
      button("Walk");
      while (performance.now() - start < 3200) {
        await new Promise(requestAnimationFrame);
        if (!calls) continue;
        calls = 0;
        const now = performance.now();
        times.push(now - last);
        last = now;
        if (!grounded && document.body.innerText.includes("1.7 m"))
          grounded = Math.round(now - start);
      }
      const resources = performance.getEntriesByType("resource");
      const failed = resources.filter((e) => e.responseStatus >= 400).length;
      if (
        !grounded ||
        !times.length ||
        failed ||
        document.body.innerText.includes("could not load")
      )
        throw Error("Incomplete descent");
      times.sort((a, b) => a - b);
      const tiles = resources.filter((e) => e.name.endsWith(".glb"));
      results.push({
        phase,
        groundedMs: grounded,
        frames: times.length,
        p95Ms: +times[Math.floor(times.length * 0.95)].toFixed(1),
        worstMs: +times.at(-1).toFixed(1),
        failed,
        glbs: tiles.length,
        lastGlbMs: Math.round(
          Math.max(0, ...tiles.map((e) => e.responseEnd - start)),
        ),
      });
    }
  } finally {
    for (const [key, fn] of originals) gl[key] = fn;
  }
  return results;
})();
