import { pageSchema, type SearchPage, type SearchRequest } from "./contracts";

let worker: Worker | undefined;
let sequence = 0;
type Pending = {
  resolve: (page: SearchPage) => void;
  reject: (reason: unknown) => void;
};
const pending = new Map<number, Pending>();

function fail(instance: Worker) {
  if (instance !== worker) return;
  worker = undefined;
  instance.terminate();
  for (const job of pending.values())
    job.reject(new Error("Place search unavailable"));
}

function start() {
  const instance = new Worker(new URL("./static.worker.ts", import.meta.url));
  instance.onerror = instance.onmessageerror = () => fail(instance);
  instance.onmessage = ({
    data,
  }: MessageEvent<{ id: number; page?: unknown }>) => {
    const job = pending.get(data.id);
    if (!job) return;
    const result = pageSchema.safeParse(data.page);
    if (result.success) job.resolve(result.data);
    else job.reject(new Error("Place search unavailable"));
  };
  return instance;
}

export function workerSearch(request: SearchRequest, signal: AbortSignal) {
  signal.throwIfAborted();
  const instance = (worker ??= start());
  const id = ++sequence;
  return new Promise<SearchPage>((resolve, reject) => {
    function cancel() {
      cleanup();
      reject(signal.reason);
      instance.postMessage({ id, cancel: true });
    }
    function cleanup() {
      clearTimeout(timer);
      pending.delete(id);
      signal.removeEventListener("abort", cancel);
    }
    // Leave time for a cold city-wide query. Restart an unresponsive worker on retry.
    const timer = setTimeout(() => fail(instance), 20000);
    pending.set(id, {
      resolve(page) {
        cleanup();
        resolve(page);
      },
      reject(reason) {
        cleanup();
        reject(reason);
      },
    });
    signal.addEventListener("abort", cancel, { once: true });
    try {
      instance.postMessage({ id, request });
    } catch {
      fail(instance);
    }
  });
}
