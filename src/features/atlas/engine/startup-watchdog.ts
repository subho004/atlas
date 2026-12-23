/**
 * Calls `fail` if startup misses its deadline. A hidden tab draws no frames,
 * so it must not count against the startup deadline.
 */
export function startupWatchdog(fail: () => void, signal: AbortSignal) {
  let timer = 0,
    deadline = 45000,
    finished = false;
  function arm(delay = deadline) {
    deadline = delay;
    clearTimeout(timer);
    if (!document.hidden) timer = window.setTimeout(fail, delay);
  }
  arm();
  document.addEventListener(
    "visibilitychange",
    () => {
      if (finished) return;
      if (document.hidden) clearTimeout(timer);
      else arm();
    },
    { signal },
  );
  return {
    arm,
    /** The first frame is up: the deadline no longer applies. */
    finish() {
      finished = true;
      clearTimeout(timer);
    },
    stop: () => clearTimeout(timer),
  };
}
