import {
  type PlaceRecord,
  type SearchRequest,
  type SearchPage,
} from "./contracts";
import { plan, regionalBox } from "./plan";
import { bucket, wordBucket } from "./shards";
import { prefixes, fuzzyOrder } from "./static-postings";
import { openStore, type Store } from "./static-store";

function candidates(input: SearchRequest, store: Store, signal: AbortSignal) {
  const { scope, x, y, building } = input;
  const box =
    scope === "nearby"
      ? [x - 500, y - 500, x + 500, y + 500]
      : scope === "view"
        ? input.bounds
        : scope === "district"
          ? [-2048, -2048, 2048, 2048]
          : undefined;
  const records = new Map<string, PlaceRecord>();
  const pages = store.manifest.pages;
  const distance = (p: PlaceRecord) => (p.x - x) ** 2 + (p.y - y) ** 2;
  function intersects(i: number, boxOverride = box) {
    const [w, s, e, n] = pages[i];
    return (
      !boxOverride ||
      (w <= boxOverride[2] &&
        s <= boxOverride[3] &&
        e >= boxOverride[0] &&
        n >= boxOverride[1])
    );
  }
  function inside(p: PlaceRecord, bounds = box) {
    return (
      !bounds ||
      (p.x >= bounds[0] &&
        p.x <= bounds[2] &&
        p.y >= bounds[1] &&
        p.y <= bounds[3] &&
        (scope !== "nearby" || distance(p) <= 250000))
    );
  }
  const loaded = new Map<number, PlaceRecord>();
  const used = new Set<number>();
  async function prefetch(text: string) {
    const packs = store.manifest.packs;
    const options = text
      .split(" ")
      .filter((k) => Object.hasOwn(packs, k))
      .map((k) => packs[k]);
    const best = options.sort((a, b) => a[1] - b[1])[0];
    if (!best || used.has(best[0])) return;
    used.add(best[0]);
    for (const [ref, p] of await store.pack(best[0])) loaded.set(ref, p);
  }
  async function read(ids: number[], wanted?: Set<number>) {
    const found = new Map<number, PlaceRecord>();
    let next = 0;
    async function drain() {
      while (next < ids.length) {
        signal.throwIfAborted();
        const id = ids[next++];
        for (const [row, p] of await store.page(id))
          if ((!wanted || wanted.has(row * 10000 + id)) && inside(p))
            found.set(row * 10000 + id, p);
      }
    }
    await Promise.all(Array.from({ length: Math.min(ids.length, 8) }, drain));
    return found;
  }
  function add(list: PlaceRecord[], limit: number, nearest: boolean) {
    if (nearest)
      list.sort(
        (a, b) =>
          distance(a) - distance(b) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
      );
    for (const place of list.slice(0, limit)) records.set(place.id, place);
  }
  async function collect(
    refs: number[],
    limit: number,
    nearest: boolean,
    local = false,
  ) {
    const camera = local ? regionalBox(input) : undefined;
    const filtered = refs.filter(
      (r) =>
        intersects(r % 10000, camera) &&
        (!local || camera || pages[r % 10000][4]),
    );
    // For ordered lists, only advance past the cap when a boundary page
    // supplied candidates outside the exact viewport or radius.
    const matches: PlaceRecord[] = [];
    for (let i = 0; i < filtered.length;) {
      const batch = filtered.slice(
        i,
        i + (nearest ? filtered.length : limit - matches.length),
      );
      const missing = batch.filter((r) => !loaded.has(r));
      const found = await read(
        [...new Set(missing.map((r) => r % 10000))],
        new Set(missing),
      );
      for (const [ref, p] of found) loaded.set(ref, p);
      for (const id of batch) {
        const place = loaded.get(id);
        if (place && inside(place, camera)) matches.push(place);
      }
      if (!nearest && matches.length >= limit) break;
      i += batch.length;
    }
    add(matches, limit, nearest);
  }
  async function ids(key: string, kind = "") {
    const table = await store.table(bucket("i", key));
    const name = kind + key;
    return Object.hasOwn(table, name) ? table[name] : [];
  }
  let previous = "",
    postings: number[] = [];
  return {
    records,
    async map() {
      if (building) return collect(await ids(building, "@"), 526, true);
      if (scope === "nearby") {
        const found = await read(
          pages.map((_, i) => i).filter((i) => intersects(i)),
        );
        add([...found.values()], 526, true);
      }
    },
    async identity(key: string) {
      const all = await Promise.all([
        ids(key),
        ids(key, "@"),
        ids("place/" + key),
      ]);
      await collect(
        [...new Set(all.flat())].sort((a, b) => a - b),
        526,
        false,
      );
    },
    async exact(text: string, raw: string) {
      const compact = text.replaceAll(" ", "");
      const [names, refs] = await Promise.all([
        store.table(wordBucket(compact)),
        ids(raw),
      ]);
      if ((names["=" + compact]?.length ?? 0) > 32) await prefetch(text);
      await collect(
        [...new Set([...(names["=" + compact] ?? []), ...refs])],
        526,
        true,
      );
    },
    async prefix(text: string, local: boolean) {
      if (text !== previous) {
        postings = (await prefixes(store, text)).sort((a, b) => a - b);
        previous = text;
      }
      if (!local && !box && postings.length > 32) await prefetch(text);
      await collect(postings, local ? 300 : 360, local, local);
    },
    async fuzzy(text: string) {
      await collect(await fuzzyOrder(store, text), 100, false);
    },
  };
}

export async function staticSearch(
  input: SearchRequest,
  signal: AbortSignal,
): Promise<SearchPage> {
  const store = await openStore(signal);
  const steps = plan(input, candidates(input, store, signal));
  let step = steps.next();
  while (!step.done) {
    await step.value;
    signal.throwIfAborted();
    step = steps.next();
  }
  return step.value;
}
