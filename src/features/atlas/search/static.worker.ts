import type { SearchRequest } from "./contracts";
import { staticSearch } from "./static-engine";

type Query =
  { id: number; request: SearchRequest } | { id: number; cancel: true };
const active = new Map<number, AbortController>();

self.onmessage = async ({ data }: MessageEvent<Query>) => {
  const { id } = data;
  if ("cancel" in data) {
    active.get(id)?.abort();
    return;
  }
  const controller = new AbortController();
  active.set(id, controller);
  const { signal } = controller;
  try {
    const page = await staticSearch(data.request, signal);
    if (!signal.aborted) self.postMessage({ id, page });
  } catch {
    if (!signal.aborted) self.postMessage({ id });
  } finally {
    active.delete(id);
  }
};
