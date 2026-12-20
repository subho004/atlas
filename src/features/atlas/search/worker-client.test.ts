import { afterEach, expect, it, vi } from "vitest";
import type { SearchRequest } from "./contracts";

vi.mock("./mode", () => ({ STATIC_SEARCH: true }));

const workers: TestWorker[] = [];
class TestWorker {
  constructor() {
    workers.push(this);
  }
  postMessage =
    vi.fn<
      (value: { id: number; request?: SearchRequest; cancel?: true }) => void
    >();
  terminate = vi.fn();
  onmessage?: (event: { data: unknown }) => void;
  onerror?: () => void;
  reply(index: number, page: unknown) {
    const [{ id }] = this.postMessage.mock.calls[index];
    this.onmessage?.({ data: { id, page } });
  }
}

async function setup() {
  vi.stubGlobal("Worker", TestWorker);
  vi.stubGlobal("fetch", vi.fn());
  const { findPlaces } = await import("./client");
  return findPlaces;
}
const request = { q: "Urban Vault 468", x: 0, y: 0 };
const empty = { items: [], next: null };
afterEach(() => {
  workers.length = 0;
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.resetModules();
});

it("lazily shares one worker across picks and searches without caching cancelled replies", async () => {
  const find = await setup();
  expect(workers).toHaveLength(0);
  const controller = new AbortController();
  const signal = new AbortController().signal;
  const stale = find(request, controller.signal);
  const pick = find({ q: "", building: "abc", x: 1, y: 2 }, signal);
  controller.abort();
  await expect(stale).rejects.toMatchObject({ name: "AbortError" });
  expect(workers).toHaveLength(1);
  const [worker] = workers;
  expect(worker.postMessage).toHaveBeenLastCalledWith({
    id: worker.postMessage.mock.calls[0][0].id,
    cancel: true,
  });
  worker.reply(0, empty);
  worker.reply(1, empty);
  await expect(pick).resolves.toEqual(empty);
  const retry = find(request, signal);
  worker.reply(3, empty);
  await expect(retry).resolves.toEqual(empty);
  await expect(find(request, signal)).resolves.toEqual(empty);
  expect(worker.postMessage).toHaveBeenCalledTimes(4);
  expect(fetch).not.toHaveBeenCalled();
});

it("rejects invalid responses and retries after a worker failure", async () => {
  const find = await setup();
  const signal = new AbortController().signal;
  const malformed = find(request, signal);
  workers[0].reply(0, { items: [{}], next: null });
  await expect(malformed).rejects.toThrow();
  const failed = find(request, signal);
  workers[0].onerror?.();
  await expect(failed).rejects.toThrow();
  expect(workers[0].terminate).toHaveBeenCalledOnce();
  const retry = find(request, signal);
  workers[1].reply(0, empty);
  await expect(retry).resolves.toEqual(empty);
});

it("disposes a stalled worker and clears all pending jobs", async () => {
  const find = await setup();
  vi.useFakeTimers();
  const signal = new AbortController().signal;
  const jobs = [
    find(request, signal),
    find({ ...request, offset: 10 }, signal),
  ];
  vi.advanceTimersByTime(20000);
  for (const job of jobs) await expect(job).rejects.toThrow();
  expect(vi.getTimerCount()).toBe(0);
  expect(workers[0].terminate).toHaveBeenCalledOnce();
});
