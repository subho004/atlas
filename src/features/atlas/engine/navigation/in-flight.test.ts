import { expect, it, vi } from "vitest";
import { inFlight } from "./in-flight";

function deferred() {
  const signals: AbortSignal[] = [];
  let settle: (value: string) => void = () => {};
  const load = vi.fn((_: string, signal: AbortSignal) => {
    signals.push(signal);
    return new Promise<string>((resolve) => (settle = resolve));
  });
  return { load, signals, settle: (value: string) => settle(value) };
}

it("shares one load between concurrent callers and reloads afterwards", async () => {
  const source = deferred();
  const get = inFlight(source.load);
  const signal = new AbortController().signal;
  const both = Promise.all([get("a", signal), get("a", signal)]);
  source.settle("cell");
  expect(await both).toEqual(["cell", "cell"]);
  expect(source.load).toHaveBeenCalledTimes(1);
  await Promise.resolve();
  void get("a", signal);
  expect(source.load).toHaveBeenCalledTimes(2);
});

it("cancels the load only when its last caller leaves", async () => {
  const source = deferred();
  const get = inFlight(source.load);
  const first = new AbortController(),
    second = new AbortController();
  const a = get("a", first.signal),
    b = get("a", second.signal);
  first.abort(new Error("left"));
  await expect(a).rejects.toThrow("left");
  expect(source.signals[0].aborted).toBe(false);
  second.abort(new Error("gone"));
  await expect(b).rejects.toThrow("gone");
  expect(source.signals[0].aborted).toBe(true);
  void get("a", new AbortController().signal);
  expect(source.load).toHaveBeenCalledTimes(2);
});

it("does not remember a failure", async () => {
  const load = vi
    .fn()
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValue("cell");
  const get = inFlight<string>(load);
  const signal = new AbortController().signal;
  await expect(get("a", signal)).rejects.toThrow("offline");
  expect(await get("a", signal)).toBe("cell");
});
