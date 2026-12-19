// Optional WebGL 2 timing in agent-browser, separate from the FPS run.
// Start at the first submission to Cesium's canvas. End inside that RAF
// callback so the wait for the next browser refresh isn't in the query.
(async () => {
  const gl = document
    .querySelector(".cesium-widget canvas")
    .getContext("webgl2");
  const timer = gl?.getExtension("EXT_disjoint_timer_query_webgl2");
  if (!timer) return { supported: false };
  const native = window.requestAnimationFrame;
  const frame = () => new Promise((resolve) => native.call(window, resolve));
  const pending = [],
    ns = [],
    originals = new Map();
  let inside = false,
    active,
    done = false;
  try {
    for (const method of [
      "drawElements",
      "drawArrays",
      "drawElementsInstanced",
      "drawArraysInstanced",
    ]) {
      const original = gl[method];
      originals.set(method, original);
      gl[method] = function (...args) {
        if (
          inside &&
          !active &&
          !done &&
          ns.length + pending.length < 60 &&
          !gl.getQuery(timer.TIME_ELAPSED_EXT, gl.CURRENT_QUERY)
        ) {
          active = gl.createQuery();
          if (active) gl.beginQuery(timer.TIME_ELAPSED_EXT, active);
        }
        return original.apply(this, args);
      };
    }
    window.requestAnimationFrame = (cb) =>
      native.call(window, (t) => {
        inside = true;
        try {
          cb(t);
        } finally {
          inside = false;
          if (active) {
            gl.endQuery(timer.TIME_ELAPSED_EXT);
            pending.push(active);
            active = undefined;
          }
        }
      });
    for (let i = 0; i < 95 && ns.length < 60; i++) {
      await frame();
      if (gl.getParameter(timer.GPU_DISJOINT_EXT))
        return { supported: true, disjoint: true };
      while (
        pending.length &&
        gl.getQueryParameter(pending[0], gl.QUERY_RESULT_AVAILABLE)
      ) {
        const q = pending.shift();
        ns.push(gl.getQueryParameter(q, gl.QUERY_RESULT));
        gl.deleteQuery(q);
      }
    }
  } finally {
    done = true;
    window.requestAnimationFrame = native;
    for (const [method, original] of originals) gl[method] = original;
    for (const q of pending) gl.deleteQuery(q);
  }
  const ms = ns.sort((a, b) => a - b).map((n) => n / 1e6);
  return {
    supported: true,
    samples: ms.length,
    medianMs: ms[Math.floor(ms.length / 2)],
    p95Ms: ms[Math.floor(ms.length * 0.95)],
  };
})();
