/** Check the search route against every label in the original HSR release. */
import { readFileSync } from "node:fs";

const { places } = JSON.parse(readFileSync("public/atlas/data.json", "utf8"));
const times = [],
  ranks = [],
  misses = [];
let queries = 0;
const start = performance.now();
for (const { name } of places) {
  const url = new URL("http://localhost:3130/api/v1/places");
  url.search = new URLSearchParams({
    q: name,
    x: "0",
    y: "0",
    limit: "10",
  }).toString();
  const begin = performance.now();
  const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
  const { data } = await res.json();
  if (!res.ok || !data) throw Error("Search failed for " + name);
  times.push(performance.now() - begin);
  queries += Number(res.headers.get("X-Search-Queries"));
  const index = data.fallback
    ? -1
    : data.items.findIndex(
        (p) => p.inScene && (p.name === name || p.aliases.includes(name)),
      );
  if (index < 0) misses.push(name);
  ranks.push(index + 1);
}
times.sort((a, b) => a - b);
const percentile = (p) =>
  Math.round(times[Math.ceil(times.length * p) - 1] * 100) / 100;
console.log({
  cases: ranks.length,
  top: [1, 5, 10].map((k) => ranks.filter((r) => r > 0 && r <= k).length),
  mrr: ranks.reduce((sum, r) => sum + (r ? 1 / r : 0), 0) / ranks.length,
  queries,
  elapsedMs: Math.round(performance.now() - start),
  p50: percentile(0.5),
  p95: percentile(0.95),
  max: percentile(1),
  misses,
});
if (misses.length) process.exitCode = 1;
