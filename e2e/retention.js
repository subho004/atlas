// One W28 lap through the same three quick tours, under agent-browser eval.
(async () => {
  const wait = (ms) => new Promise((done) => setTimeout(done, ms));
  async function until(read) {
    const end = performance.now() + 3000;
    for (;;) {
      const found = read();
      if (found) return found;
      if (performance.now() >= end) throw Error("Tour did not settle");
      await wait(50);
    }
  }
  const coordinates = () =>
    document.body.innerText.match(/[\d.]+° N · [\d.]+° E/)?.[0];
  const stops = {};
  for (const place of [
    "Swabhiman Park",
    "Service Road · crossing",
    "27th Main · shopfronts",
  ]) {
    const last = coordinates();
    document.querySelector("header button").click();
    const tour = await until(() =>
      Array.from(document.querySelectorAll("dialog[open] [data-tour]")).find(
        (item) => item.textContent.trim() === place,
      ),
    );
    tour.click();
    await until(
      () =>
        !document.querySelector('dialog,[role="status"]') &&
        coordinates() &&
        coordinates() !== last,
    );
    // Match the product audit's sampling window after relocating.
    await wait(2500);
    stops[place] = coordinates();
  }

  document.querySelector('[aria-label="Environment"]').click();
  const load = await until(
    () =>
      document.querySelector('[aria-label="Rendering performance"]')?.innerText,
  );
  const activity = await until(
    () => document.querySelector('[aria-label="Local activity"]')?.innerText,
  );
  document.querySelector('dialog [aria-label="Close"]').click();
  await until(() => !document.querySelector("dialog"));
  window.gc();
  await wait(400);
  window.gc();
  const heap = performance.memory.usedJSHeapSize;
  const entries = performance.getEntriesByType("resource");
  const glbs = entries.filter((entry) => entry.name.endsWith(".glb"));
  const canvases = document.querySelectorAll(
    '[aria-label="Bengaluru 3D view"] canvas',
  ).length;
  const results = {
    heap,
    stops,
    load,
    activity,
    canvases,
    glbs: glbs.length,
    distinctGlbs: new Set(glbs.map((entry) => entry.name)).size,
    transferBytes: entries.reduce((sum, entry) => sum + entry.transferSize, 0),
    failed: entries.filter((entry) => entry.responseStatus >= 400).length,
  };
  if (
    results.failed ||
    canvases !== 1 ||
    !load.includes("visible tiles") ||
    !activity.includes("pool slots")
  )
    throw Error(JSON.stringify(results));
  return results;
})();
