// Injected before page scripts by e2e/perf/run.mjs. Counts WebGL work, frame
// pacing and long tasks. GPU byte figures are estimates from upload sizes: they
// ignore driver padding and count uncompressed texels as four bytes.
(() => {
  if (window.__perf) return;
  performance.setResourceTimingBufferSize(20000);
  const gpu = { buffers: new Map(), textures: new Map(), targets: new Map() };
  let frames = [],
    cpu = [],
    draws = 0,
    triangles = 0,
    longTasks = [],
    frameDraws = [],
    frameTriangles = [],
    since = 0,
    previous = 0,
    resources = 0;
  const vitals = { fcp: 0, lcp: 0, ready: 0, blocking: 0 };

  function observe(type, callback) {
    try {
      new PerformanceObserver((list) =>
        list.getEntries().forEach(callback),
      ).observe({ type, buffered: true });
    } catch {
      // Entry type unsupported in this engine.
    }
  }
  observe("paint", (e) => {
    if (e.name === "first-contentful-paint") vitals.fcp = e.startTime;
  });
  observe("largest-contentful-paint", (e) => (vitals.lcp = e.startTime));
  observe("longtask", (e) => {
    longTasks.push(e.duration);
    if (!vitals.ready) vitals.blocking += Math.max(0, e.duration - 50);
  });

  const native = window.requestAnimationFrame.bind(window);
  let current = 0,
    spent = 0;
  function close() {
    if (!current) return;
    cpu.push(spent);
    frameDraws.push(draws);
    frameTriangles.push(triangles);
    if (previous) frames.push(current - previous);
    previous = current;
    spent = draws = triangles = 0;
  }
  window.requestAnimationFrame = (callback) =>
    native((time) => {
      // Only frames that submit WebGL work count as rendered frames, so a
      // capped render rate is reported instead of the display refresh rate.
      if (time !== current && draws) {
        close();
      }
      current = time;
      const start = performance.now();
      try {
        callback(time);
      } finally {
        spent += performance.now() - start;
      }
    });

  const sizes = (map) => [...map.values()].reduce((a, b) => a + b, 0);
  function wrap(proto, name, after) {
    const original = proto[name];
    if (!original) return;
    proto[name] = function (...args) {
      const result = original.apply(this, args);
      after.call(this, args, result);
      return result;
    };
  }
  const bound = new WeakMap();
  const bindings = (gl) => {
    if (!bound.has(gl)) bound.set(gl, {});
    return bound.get(gl);
  };
  const GL = window.WebGL2RenderingContext?.prototype;
  if (GL) {
    const count = (mode, vertices, instances = 1) => {
      draws++;
      if (mode === 4) triangles += (vertices / 3) * instances;
    };
    wrap(GL, "drawArrays", ([mode, , n]) => count(mode, n));
    wrap(GL, "drawElements", ([mode, n]) => count(mode, n));
    wrap(GL, "drawArraysInstanced", ([mode, , n, i]) => count(mode, n, i));
    wrap(GL, "drawElementsInstanced", ([mode, n, , , i]) => count(mode, n, i));
    wrap(GL, "bindBuffer", function ([target, buffer]) {
      bindings(this)[target] = buffer;
    });
    wrap(GL, "bufferData", function ([target, data]) {
      const buffer = bindings(this)[target];
      if (buffer)
        gpu.buffers.set(
          buffer,
          typeof data === "number" ? data : (data?.byteLength ?? 0),
        );
    });
    wrap(GL, "deleteBuffer", ([b]) => gpu.buffers.delete(b));
    wrap(GL, "bindTexture", function ([target, texture]) {
      bindings(this)["t" + target] = texture;
    });
    const texture = (gl, target) =>
      bindings(gl)["t" + (target >= 34069 && target <= 34074 ? 34067 : target)];
    const levels = new WeakMap();
    function level(gl, target, index, bytes) {
      const key = texture(gl, target);
      if (!key) return;
      if (!levels.has(key)) levels.set(key, {});
      levels.get(key)[target + ":" + index] = bytes;
      gpu.textures.set(
        key,
        Object.values(levels.get(key)).reduce((a, b) => a + b, 0),
      );
    }
    wrap(GL, "texImage2D", function (a) {
      const source = a.length === 6 ? a[5] : undefined;
      const w = source ? source.width : a[3],
        h = source ? source.height : a[4];
      level(this, a[0], a[1], w * h * 4);
    });
    wrap(GL, "compressedTexImage2D", function (a) {
      level(this, a[0], a[1], a[6]?.byteLength ?? 0);
    });
    wrap(GL, "texStorage2D", function ([target, n, , w, h]) {
      level(this, target, 0, w * h * 4 * (n > 1 ? 4 / 3 : 1));
    });
    wrap(GL, "generateMipmap", function ([target]) {
      const key = texture(this, target);
      if (key && gpu.textures.has(key))
        gpu.textures.set(key, (gpu.textures.get(key) * 4) / 3);
    });
    wrap(GL, "deleteTexture", ([t]) => gpu.textures.delete(t));
    wrap(GL, "bindRenderbuffer", function ([, buffer]) {
      bindings(this).render = buffer;
    });
    wrap(GL, "renderbufferStorage", function ([, , w, h]) {
      gpu.targets.set(bindings(this).render, w * h * 4);
    });
    wrap(GL, "renderbufferStorageMultisample", function ([, samples, , w, h]) {
      gpu.targets.set(bindings(this).render, w * h * 4 * samples);
    });
    wrap(GL, "deleteRenderbuffer", ([b]) => gpu.targets.delete(b));
  }

  new MutationObserver((_, observer) => {
    if (
      document.querySelector("[data-altitude]") &&
      !document.querySelector("[role=status]")
    ) {
      vitals.ready = performance.now();
      observer.disconnect();
    }
  }).observe(document, { childList: true, subtree: true });

  const at = (list, q) => {
    if (!list.length) return 0;
    const sorted = [...list].sort((a, b) => a - b);
    return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))];
  };
  const round = (n) => Math.round(n * 10) / 10;
  const mb = (n) => round(n / 1048576);
  const transfer = () => {
    const list = performance.getEntriesByType("resource").slice(resources);
    return {
      requests: list.length,
      transferMB: mb(list.reduce((a, e) => a + e.transferSize, 0)),
      decodedMB: mb(list.reduce((a, e) => a + e.decodedBodySize, 0)),
    };
  };
  window.__perf = {
    reset() {
      frames = [];
      cpu = [];
      longTasks = [];
      frameDraws = [];
      frameTriangles = [];
      previous = 0;
      since = performance.now();
      resources = performance.getEntriesByType("resource").length;
    },
    report() {
      const seconds = (performance.now() - since) / 1000;
      return {
        seconds: round(seconds),
        frames: frames.length,
        fps: round(frames.length / seconds),
        frameP50: round(at(frames, 0.5)),
        frameP95: round(at(frames, 0.95)),
        frameP99: round(at(frames, 0.99)),
        over50ms: frames.filter((f) => f > 50).length,
        cpuP50: round(at(cpu, 0.5)),
        cpuP95: round(at(cpu, 0.95)),
        draws: at(frameDraws, 0.5),
        triangles: Math.round(at(frameTriangles, 0.5)),
        longTasks: longTasks.length,
        longTaskMs: Math.round(longTasks.reduce((a, b) => a + b, 0)),
        heapMB: performance.memory ? mb(performance.memory.usedJSHeapSize) : 0,
        bufferMB: mb(sizes(gpu.buffers)),
        textureMB: mb(sizes(gpu.textures)),
        targetMB: mb(sizes(gpu.targets)),
        buffers: gpu.buffers.size,
        textures: gpu.textures.size,
        ...transfer(),
      };
    },
    startup() {
      return {
        ...transfer(),
        fcpMs: Math.round(vitals.fcp),
        lcpMs: Math.round(vitals.lcp),
        readyMs: Math.round(vitals.ready),
        blockingMs: Math.round(vitals.blocking),
        longTasks: longTasks.length,
      };
    },
  };
})();
