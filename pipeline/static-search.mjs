/** Publish the staged SQLite release as versioned, independent web search shards. */
import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";
import {
  readFileSync,
  readdirSync,
  existsSync,
  mkdirSync,
  writeFileSync,
  rmSync,
} from "node:fs";
import {
  normalize,
  locationTerms,
} from "../src/features/atlas/search/normalize.ts";
import {
  bucket,
  wordBucket,
  grams,
  pageSize,
  format,
} from "../src/features/atlas/search/shards.ts";

const root = ".atlas/search-index";
const db = new DatabaseSync(".atlas/places.sqlite", { readOnly: true });
const hash = createHash("sha256")
  .update(JSON.stringify(db.prepare("SELECT * FROM keys").get()))
  .update(readFileSync(import.meta.filename))
  .update(readFileSync("src/features/atlas/search/shards.ts"));
for (const { n, id } of db
  .prepare("SELECT n,id FROM sites ORDER BY n")
  .iterate())
  hash.update(JSON.stringify([n, id]));
const revision = hash.digest("hex").slice(0, 20);

function build() {
  const start = performance.now();
  const dir = root + "/" + revision;
  rmSync(root, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  let size = 0;
  const files = [];
  function publish(id, rows) {
    const blob = gzipSync(JSON.stringify(rows), { level: 4 });
    files.push(id);
    size += blob.length;
    writeFileSync(dir + "/" + id + ".bin", blob);
  }
  const shards = new Map();
  function push(id, key, ...values) {
    if (!shards.has(id)) shards.set(id, Object.create(null));
    const shard = shards.get(id);
    (shard[key] ??= []).push(...values);
  }
  // Split the district from the rest of the city and use a spatial median
  // partition so dense neighbourhoods stay in a small set of adjacent pages.
  const rows = db.prepare("SELECT n,x,y FROM sites ORDER BY n").all();
  const district = ({ x, y }) => Math.max(Math.abs(x), Math.abs(y)) <= 2048;
  const pages = [];
  const get = db.prepare("SELECT payload FROM sites WHERE n=?");
  let totalLength = 0;
  function index(p, ref) {
    const names = [
      ...new Set([p.name, ...p.aliases].map(normalize).filter(Boolean)),
    ];
    const labels = names.map((n) => n.replaceAll(" ", ""));
    const facts =
      normalize([p.category, p.subcategory].join(" ")) + " " + locationTerms(p);
    const tokens = new Set(
      [...names, ...labels, facts].join(" ").split(" ").filter(Boolean),
    );
    const labelTokens = new Set([...names, ...labels].join(" ").split(" "));
    const short = new Set();
    for (const token of tokens) {
      const tag = labelTokens.has(token) ? "+" : "";
      if (token.length >= 3 || /^\p{N}+$/u.test(token))
        push(wordBucket(token), tag + token, ref);
      if (!/^\p{N}+$/u.test(token)) {
        for (const length of [1, 2])
          short.add(tag + "~" + token.slice(0, length));
      }
    }
    for (const t of short) push(wordBucket(t.split("~")[1]), t, ref);
    for (const label of new Set(labels))
      push(wordBucket(label), "=" + label, ref);
    for (const key of new Set([p.id, ...p.sources]))
      push(bucket("i", key), key, ref);
    if (p.building) push(bucket("i", p.building), "@" + p.building, ref);
    const counts = new Map();
    const trigrams = grams(labels.join(" "));
    totalLength += trigrams.length;
    for (const g of trigrams) counts.set(g, (counts.get(g) ?? 0) + 1);
    for (const [g, tf] of counts)
      push(bucket("g", g), g, ref, trigrams.length, tf);
  }
  function partition(points, local) {
    if (!points.length) return;
    let w = Infinity,
      s = Infinity,
      e = -Infinity,
      n = -Infinity;
    for (const { x, y } of points) {
      w = Math.min(w, x);
      e = Math.max(e, x);
      s = Math.min(s, y);
      n = Math.max(n, y);
    }
    if (points.length > pageSize) {
      const axis = e - w > n - s ? "x" : "y";
      points.sort((a, b) => a[axis] - b[axis] || a.n - b.n);
      const mid = Math.floor(points.length / 2);
      partition(points.slice(0, mid), local);
      partition(points.slice(mid), local);
      return;
    }
    const page = pages.length;
    pages.push([w, s, e, n, local]);
    publish(
      "p" + page,
      points.map(({ n }) => {
        const record = JSON.parse(get.get(n).payload);
        // Preserve SQLite's row order for the citywide candidate cap.
        index(record, n * 10000 + page);
        return [n, record];
      }),
    );
  }
  partition(rows.filter(district), true);
  partition(
    rows.filter((p) => !district(p)),
    false,
  );
  if (pages.length >= 10000) throw Error("Too many spatial pages");
  for (const [id, shard] of shards) publish(id, shard);
  // Pack frequently co-requested rows together. A pack is an optional
  // read accelerator only. Spatial pages remain authoritative on misses.
  const popular = new Map();
  for (const [id, table] of shards) {
    if (!/^[sw]/.test(id)) continue;
    for (const [token, refs] of Object.entries(table)) {
      if (token.startsWith("=")) continue;
      const key = token.replace(/^\+?~?/, "");
      if (key.length < 2) continue;
      popular.set(key, (popular.get(key) ?? 0) + refs.length);
    }
  }
  const packs = Object.create(null);
  const top = [...popular]
    .filter(([, n]) => n >= 100)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 1200);
  for (const [i, [key]] of top.entries()) {
    const table = shards.get(wordBucket(key));
    const refs = new Set();
    const short = key.length < 3 && !/^\p{N}+$/u.test(key);
    for (const [token, list] of Object.entries(table)) {
      const word = token.replace(/^\+/, "");
      if (
        short
          ? word !== "~" + key
          : /^\p{N}+$/u.test(key)
            ? word !== key
            : !word.startsWith(key)
      )
        continue;
      for (const ref of list) refs.add(ref);
    }
    const sorted = [...refs].sort((a, b) => a - b);
    const keep = sorted.length <= 2300 ? sorted : sorted.slice(0, 360);
    const packed = new Set([...keep, ...(table["=" + key] ?? [])]);
    packs[key] = [i, sorted.length];
    publish(
      "b" + i,
      [...packed].map((ref) => [
        ref,
        JSON.parse(get.get(Math.floor(ref / 10000)).payload),
      ]),
    );
  }
  const manifest = {
    packs,
    format,
    revision,
    pages,
    files: files.filter((f) => !/^[pb]/.test(f)),
    count: rows.length,
    average: totalLength / rows.length,
  };
  writeFileSync(root + "/manifest.json", JSON.stringify(manifest));
  console.info(
    `action=search.export records=${rows.length} shards=${files.length} bytes=${size} dur_ms=${Math.round(performance.now() - start)}`,
  );
}
const file = root + "/manifest.json";
function complete() {
  if (!existsSync(file) || !existsSync(root + "/" + revision)) return false;
  const m = JSON.parse(readFileSync(file));
  if (m.revision !== revision) return false;
  const entries = new Set(readdirSync(root + "/" + revision));
  return (
    m.files.every((k) => entries.has(k + ".bin")) &&
    m.pages.every((_, i) => entries.has("p" + i + ".bin")) &&
    Object.values(m.packs).every(([i]) => entries.has("b" + i + ".bin"))
  );
}
if (!complete()) build();
db.close();
