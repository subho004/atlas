import { z } from "zod";
import { placeSchema, type PlaceRecord } from "./contracts";
import { format } from "./shards";

const number = z.number().finite();
const manifestSchema = z.object({
  format: z.literal(format),
  revision: z.string().regex(/^[0-9a-f]{20}$/),
  packs: z.record(z.string(), z.tuple([number, number])),
  files: z.array(z.string()),
  count: number.positive(),
  average: number.positive(),
  pages: z.array(z.tuple([number, number, number, number, z.boolean()])),
});
type Manifest = z.infer<typeof manifestSchema>;
const pageSchema = z.array(z.tuple([number, placeSchema]));
type Page = [number, PlaceRecord][];
const tableSchema = z.record(z.string(), z.array(number));
type Table = Record<string, number[]>;

// Leave persistent storage and eviction to the HTTP cache. Keep decoded copies
// in the worker only, bounded by both file count and uncompressed bytes.
const cache = new Map<string, { value: Page | Table; bytes: number }>();
let retained = 0;
let current: Manifest | undefined;
function remember(key: string, value: Page | Table, bytes: number) {
  if (cache.has(key)) return;
  cache.set(key, { value, bytes });
  retained += bytes;
  while (retained > 12 * 1024 * 1024 || cache.size > 192) {
    const oldest = cache.keys().next().value;
    if (!oldest) break;
    retained -= cache.get(oldest)?.bytes ?? 0;
    cache.delete(oldest);
  }
}

async function load(manifest: Manifest, id: string, signal: AbortSignal) {
  signal.throwIfAborted();
  const path = "/search-index/" + manifest.revision + "/" + id + ".bin";
  const hit = cache.get(path);
  if (hit) {
    cache.delete(path);
    cache.set(path, hit);
    return hit.value;
  }
  const response = await fetch(path, { signal, cache: "force-cache" });
  if (!response.ok || !response.body) {
    // A tab may outlive a deployment. Re-read the manifest on the next query.
    if (current === manifest) current = undefined;
    throw Error("Missing place shard");
  }
  const stream = response.body.pipeThrough(new DecompressionStream("gzip"));
  const bytes = await new Response(stream).arrayBuffer();
  signal.throwIfAborted();
  const raw = JSON.parse(new TextDecoder().decode(bytes));
  const value = /^[pb]/.test(id)
    ? pageSchema.parse(raw)
    : tableSchema.parse(raw);
  remember(path, value, bytes.byteLength);
  return value;
}
export async function openStore(signal: AbortSignal) {
  if (!current) {
    const res = await fetch("/search-index/manifest.json", {
      signal,
      cache: "no-cache",
    });
    if (!res.ok) throw Error("Missing place index");
    current = manifestSchema.parse(await res.json());
  }
  const manifest = current;
  const files = new Set(manifest.files);
  const pending = new Map<string, Promise<Table>>();
  function table(id: string) {
    if (!files.has(id)) return Promise.resolve<Table>({});
    const cached = pending.get(id);
    if (cached) return cached;
    const value = load(manifest, id, signal) as Promise<Table>;
    pending.set(id, value);
    return value;
  }
  return {
    manifest,
    table,
    pack: (id: number) => load(manifest, "b" + id, signal) as Promise<Page>,
    page: (id: number) => load(manifest, "p" + id, signal) as Promise<Page>,
  };
}
export type Store = Awaited<ReturnType<typeof openStore>>;
