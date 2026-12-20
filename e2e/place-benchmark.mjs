// Run node e2e/place-benchmark.mjs against the local Atlas server with its search index.
// Each positive has one target in sites.payload. Keep the canonical ID fixed across
// spelling changes and locality ties. The camera is at the HSR district origin.
import { cases, negatives } from "./place-cases.mjs";
const tests = [...cases, ...negatives.map((q) => [q, "Number fallback"])];
const percent = (n, total) =>
  total ? ((100 * n) / total).toFixed(1) + "%" : "—";

function duplicateCount(items) {
  const seen = new Set();
  let count = 0;
  for (const item of items) {
    // Multiple shops can occupy one building and different branches can share a name.
    const name = item.name
      .normalize("NFKC")
      .toLowerCase()
      .replace(/[^\p{L}\p{M}\p{N}]/gu, "");
    const keys = [
      "id/" + item.id,
      "point/" + name + "/" + item.x + "/" + item.y,
      ...item.sources.filter((s) => s.startsWith("place/")),
    ];
    if (keys.some((k) => seen.has(k))) count++;
    keys.forEach((k) => seen.add(k));
  }
  return count;
}

async function search(q) {
  const url = new URL("http://localhost:3130/api/v1/places");
  url.search = new URLSearchParams({
    q,
    x: "0",
    y: "0",
    limit: "10",
  }).toString();
  const start = performance.now();
  const response = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  if (!response.ok) throw Error(q + " returned HTTP " + response.status);
  const payload = await response.json();
  const elapsed = performance.now() - start;
  const queries = response.headers.get("x-search-queries");
  if (
    payload.status !== "success" ||
    !Array.isArray(payload.data?.items) ||
    payload.data.items.length > 10 ||
    !/^\d+$/.test(queries ?? "")
  )
    throw Error("Invalid page or missing SQL count for " + q);
  return { ...payload.data, elapsed, queries: Number(queries) };
}

const times = [],
  ranks = [],
  failures = [];
let duplicates = 0,
  rows = 0,
  sql = 0,
  passedNegatives = 0;
console.log(
  "| Query | Expected | Rank or check | HTTP ms | SQL queries | Duplicate rate |",
);
console.log("|---|---|---:|---:|---:|---:|");
for (const [q, expected, id, source] of tests) {
  const { items, elapsed, queries, fallback } = await search(q);
  times.push(elapsed);
  const repeated = duplicateCount(items);
  duplicates += repeated;
  rows += items.length;
  sql += queries;
  let result;
  if (id) {
    const index = items.findIndex((p) => p.id === id && p.name === expected);
    const rank = fallback ? 0 : index + 1;
    ranks.push(rank);
    result = rank || "Miss";
    if (!rank) failures.push(q + " missed " + id);
    else if (
      source &&
      ![source, "place/" + id].every((s) => items[index].sources.includes(s))
    )
      failures.push(q + " lost a source reference");
  } else {
    const ok =
      fallback === "number" &&
      items.length > 0 &&
      /^urban\s*vault\b/i.test(items[0].name);
    result = ok ? "Pass" : "Fail";
    if (ok) passedNegatives++;
    else failures.push(q + " did not return a labelled number fallback");
  }
  if (repeated) failures.push(q + " returned duplicates");
  console.log(
    "| " +
      [
        q,
        expected,
        result,
        elapsed.toFixed(1),
        queries,
        percent(repeated, items.length),
      ].join(" | ") +
      " |",
  );
}

times.sort((a, b) => a - b);
const percentile = (p) => times[Math.ceil(p * times.length) - 1].toFixed(1);
const mrr = ranks.reduce((sum, r) => sum + (r ? 1 / r : 0), 0) / ranks.length;
const recalls = [1, 5, 10].map(
  (k) =>
    "Recall@" +
    k +
    " " +
    percent(ranks.filter((r) => r > 0 && r <= k).length, ranks.length),
);
console.log(
  "\n" +
    ranks.length +
    " positive cases · " +
    recalls.join(" · ") +
    " · MRR@10 " +
    mrr.toFixed(3),
);
console.log(
  "\nNumber fallback checks " + passedNegatives + "/" + negatives.length,
);
console.log(
  "\n" +
    times.length +
    " serial requests · p50 " +
    percentile(0.5) +
    " ms · p95 " +
    percentile(0.95) +
    " ms · " +
    sql +
    " SQL queries · duplicate rate " +
    percent(duplicates, rows) +
    " (" +
    duplicates +
    "/" +
    rows +
    ")",
);
if (failures.length) {
  console.error(failures.join("\n"));
  process.exitCode = 1;
}
