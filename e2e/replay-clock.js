// Only loaded by agent-browser in a fresh test tab. Advance the real renderer
// by one 20 Hz simulation step per frame and hold the canvas for screenshots.
// All timing measurements and recordings happen BEFORE this clock is installed.
(async () => {
  const native = window.requestAnimationFrame.bind(window);
  const frame = () => new Promise((resolve) => native(resolve));
  const pending = new Map();
  let serial = 0;
  window.requestAnimationFrame = (fn) => {
    pending.set(--serial, fn);
    return serial;
  };
  const cancel = window.cancelAnimationFrame.bind(window);
  window.cancelAnimationFrame = (key) =>
    key < 0 ? pending.delete(key) : cancel(key);

  await frame();
  let timestamp = await frame();
  function advance() {
    timestamp += 50;
    if (!pending.size) throw Error("Render loop ended");
    const callbacks = [...pending.keys()];
    for (const key of callbacks) {
      const fn = pending.get(key);
      pending.delete(key);
      if (fn) fn(timestamp);
    }
  }
  // Prime a frame before Replay so the previous tick's wall time is excluded.
  advance();
  const replay = [...document.querySelectorAll("dialog button")].find(
    (button) => button.textContent.trim() === "Replay",
  );
  const close = document.querySelector('dialog button[aria-label="Close"]');
  if (!replay || replay.disabled || !close)
    throw Error("Open Environment first");
  replay.click();
  close.click();
  await frame();
  let tick = 0;
  window.captureAtlasTick = async (target) => {
    if (!Number.isInteger(target) || target <= tick)
      throw Error("Invalid tick");
    while (tick < target) {
      await frame();
      advance();
      tick++;
    }
    await frame();
    const canvas = document.querySelector(
      "canvas.cesium-widget-canvas, .cesium-widget canvas",
    );
    if (
      !canvas ||
      document.querySelector("dialog,[role=status]") ||
      !pending.size
    )
      throw Error("No unobstructed 3D frame");
    return {
      tick,
      elapsedMs: tick * 50,
      width: canvas.width,
      height: canvas.height,
    };
  };
  return true;
})();
