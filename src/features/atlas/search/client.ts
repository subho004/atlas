import { STATIC_SEARCH } from "./mode";
import { workerSearch } from "./worker-client";
import { z } from "zod";
import {
  pageSchema,
  requestSchema,
  type SearchPage,
  type SearchRequest,
} from "./contracts";

const responseSchema = z.object({
  status: z.literal("success"),
  data: pageSchema,
});

// Per-tab, short-lived. Failed and interrupted requests are never cached.
const recent = new Map<string, { page: SearchPage; until: number }>();

export async function findPlaces(
  input: SearchRequest,
  signal: AbortSignal,
): Promise<SearchPage> {
  const request = requestSchema.parse(input);
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries(request)) {
    if (value !== undefined) params.set(name, String(value));
  }
  signal.throwIfAborted();
  const key = params.toString();
  const cached = recent.get(key);
  if (cached && cached.until > Date.now()) return cached.page;
  const page = STATIC_SEARCH
    ? await workerSearch(request, signal)
    : await apiSearch(params, signal);
  signal.throwIfAborted();
  if (recent.size >= 48) recent.delete(recent.keys().next().value ?? "");
  recent.set(key, { page, until: Date.now() + 60000 });
  return page;
}

async function apiSearch(params: URLSearchParams, signal: AbortSignal) {
  const response = await fetch("/api/v1/places?" + params, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(6000)]),
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Place search unavailable");
  return responseSchema.parse(await response.json()).data;
}
