import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { startupWatchdog } from "./startup-watchdog";

let hidden = false,
  controller: AbortController;
function show(visible: boolean) {
  hidden = !visible;
  document.dispatchEvent(new Event("visibilitychange"));
}
function start() {
  const fail = vi.fn();
  return { fail, watchdog: startupWatchdog(fail, controller.signal) };
}

beforeEach(() => {
  vi.useFakeTimers();
  hidden = false;
  controller = new AbortController();
  vi.spyOn(document, "hidden", "get").mockImplementation(() => hidden);
});
afterEach(() => {
  controller.abort();
  vi.useRealTimers();
});

it("gives a failed tile 5 seconds", () => {
  const { fail, watchdog } = start();
  watchdog.arm(5000);
  vi.advanceTimersByTime(4999);
  expect(fail).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1);
  expect(fail).toHaveBeenCalledTimes(1);
});

it("keeps the shorter deadline for a tile that failed while hidden", () => {
  const { fail, watchdog } = start();
  show(false);
  watchdog.arm(5000);
  vi.advanceTimersByTime(60000);
  expect(fail).not.toHaveBeenCalled();
  show(true);
  vi.advanceTimersByTime(5000);
  expect(fail).toHaveBeenCalledTimes(1);
});

it.each(["finish", "stop"] as const)("never fails after %s", (end) => {
  const { fail, watchdog } = start();
  watchdog[end]();
  vi.advanceTimersByTime(60000);
  expect(fail).not.toHaveBeenCalled();
});

it("stays off when the tab is shown again after finishing", () => {
  const { fail, watchdog } = start();
  watchdog.finish();
  show(false);
  show(true);
  vi.advanceTimersByTime(60000);
  expect(fail).not.toHaveBeenCalled();
});
