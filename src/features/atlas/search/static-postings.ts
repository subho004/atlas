import { bucket, grams, wordBucket } from "./shards";
import type { Store } from "./static-store";

const numeric = /^\p{N}+$/u;
function intersect(lists: Set<number>[]) {
  const [first, ...rest] = lists.sort((a, b) => a.size - b.size);
  return Array.from(first).filter((id) => rest.every((list) => list.has(id)));
}
async function lookup(store: Store, word: string, label = false) {
  const table = await store.table(wordBucket(word));
  const digits = numeric.test(word);
  if (word.length < 3 || digits) {
    const key = digits ? word : "~" + word;
    return new Set([
      ...(table["+" + key] ?? []),
      ...(label ? [] : (table[key] ?? [])),
    ]);
  }
  const result = new Set<number>();
  for (const [token, ids] of Object.entries(table)) {
    if (!token.startsWith("+" + word) && (label || !token.startsWith(word)))
      continue;
    for (const id of ids) result.add(id);
  }
  return result;
}

// Match the SQLite expression's token conjunction, compact name and
// separated house-number variants. Don't prefix-match numeric identifiers.
export async function prefixes(store: Store, text: string) {
  const terms = [...new Set(text.split(" "))].slice(0, 20);
  const joined = text.replaceAll(" ", "");
  const words = terms.filter((t) => !numeric.test(t));
  const numbers = terms.filter((t) => numeric.test(t));
  const tasks = terms.map((t) => lookup(store, t));
  if (terms.length > 1) tasks.push(lookup(store, joined, true));
  if (numbers.length && words.length > 1)
    tasks.push(lookup(store, words.join(""), true));
  const lists = await Promise.all(tasks);
  const result = new Set(intersect(lists.slice(0, terms.length)));
  if (terms.length > 1) for (const ref of lists[terms.length]) result.add(ref);
  if (numbers.length && words.length > 1) {
    const digits = numbers.map((n) => lists[terms.indexOf(n)]);
    for (const ref of intersect([...digits, lists[terms.length + 1]]))
      result.add(ref);
  }
  return [...result];
}

export async function fuzzyOrder(store: Store, text: string) {
  const tokens = [...new Set(grams(text.replace(/[\s\p{N}]/gu, "")))].slice(
    0,
    14,
  );
  const tables = await Promise.all(
    tokens.map((g) => store.table(bucket("g", g))),
  );
  const { count, average } = store.manifest;
  const scores = new Map<number, number>();
  // Same FTS5 BM25 constants and document lengths as the local trigram table.
  tokens.forEach((g, i) => {
    const list = tables[i][g] ?? [];
    const df = list.length / 3;
    const idf = Math.max(1e-6, Math.log((count - df + 0.5) / (df + 0.5)));
    for (let j = 0; j < list.length; j += 3) {
      const ref = list[j],
        length = list[j + 1],
        frequency = list[j + 2];
      const score =
        (idf * frequency * 2.2) /
        (frequency + 1.2 * (0.25 + (0.75 * length) / average));
      scores.set(ref, (scores.get(ref) ?? 0) + score);
    }
  });
  return [...scores.keys()].sort(
    (a, b) => (scores.get(b) ?? 0) - (scores.get(a) ?? 0) || a - b,
  );
}
