// Callers that want the same resource while it is still loading share one
// request. Nothing is retained once it settles. Each caller can abort its own
// wait; the request itself is cancelled when the last caller has gone.
export function inFlight<T>(
  load: (key: string, signal: AbortSignal) => Promise<T>,
) {
  type Entry = {
    controller: AbortController;
    waiting: number;
    value: Promise<T>;
  };
  const entries = new Map<string, Entry>();
  function open(key: string) {
    const controller = new AbortController();
    const value = load(key, controller.signal);
    const entry: Entry = { controller, waiting: 0, value };
    entries.set(key, entry);
    const forget = () => {
      if (entries.get(key) === entry) entries.delete(key);
    };
    value.then(forget, forget);
    return entry;
  }
  return function get(key: string, signal: AbortSignal): Promise<T> {
    if (signal.aborted) return Promise.reject(signal.reason);
    const entry = entries.get(key) ?? open(key);
    entry.waiting++;
    return new Promise((resolve, reject) => {
      function leave() {
        reject(signal.reason);
        if (--entry.waiting) return;
        if (entries.get(key) === entry) entries.delete(key);
        entry.controller.abort(signal.reason);
      }
      signal.addEventListener("abort", leave, { once: true });
      const done = () => signal.removeEventListener("abort", leave);
      entry.value.then(
        (value) => {
          done();
          resolve(value);
        },
        (error: unknown) => {
          done();
          reject(error);
        },
      );
    });
  };
}
