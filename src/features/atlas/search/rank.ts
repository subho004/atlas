import type { PlaceRecord } from "./contracts";
import { decimalDigits, normalize, locationTerms } from "./normalize";

type Match = { score: number; reason: string };

const numeric = /^\p{N}+$/u;
function parts(text: string) {
  const terms = text.split(" ").filter(Boolean);
  const words = terms.filter((t) => !numeric.test(t));
  return {
    text,
    terms,
    words,
    numbers: terms.filter((t) => numeric.test(t)),
    compact: words.join(""),
  };
}
type Parts = ReturnType<typeof parts>;

const streetWords = new Set([
  "main",
  "cross",
  "street",
  "road",
  "avenue",
  "lane",
  "sector",
  "stage",
  "block",
  "phase",
  "feet",
  "floor",
  "level",
  "ft",
  "foot",
  "ward",
  "layout",
]);
function hasHouseNumber(address: string, number: string): boolean {
  // Inspect punctuation and ordinal suffixes before normalization loses them.
  const text = decimalDigits(address)
    .toLowerCase()
    .replace(/\b\d{3}\s+\d{3}(?=\s*[,;.]|$)/g, " ");
  for (const match of text.matchAll(
    /(?:^|[#,\s]|no[.:]\s*)(\d{1,5})(?=\s|[,;]|$)/g,
  )) {
    if (match[1] !== number) continue;
    const offset = match.index + match[0].length;
    const before =
      text
        .slice(0, offset - number.length)
        .trim()
        .split(/\s+/)
        .pop() ?? "";
    const after = text
      .slice(offset)
      .trimStart()
      .split(/[\s,;.:]/)[0];
    if (
      streetWords.has(before) ||
      streetWords.has(after) ||
      /^(?:ft|st|nd|rd|th)\.?$/.test(after)
    )
      continue;
    return true;
  }
  return false;
}

function streetNumber(query: Parts, address: string, number: string): boolean {
  return query.terms.some((word, i) => {
    if (word !== number) return false;
    const left = query.terms[i - 1];
    const right = query.terms[i + 1];
    const padded = " " + address + " ";
    return (
      (streetWords.has(right) &&
        padded.includes(" " + word + " " + right + " ")) ||
      (streetWords.has(left) && padded.includes(" " + left + " " + word + " "))
    );
  });
}

// Banded optimal string alignment distance. Numbers never enter this function.
// Limit to two edits and three rolling rows even for transpositions.
function edits(q: string, candidate: string): number {
  if (
    q.length < 4 ||
    Math.abs(q.length - candidate.length) > 2 ||
    q.length > 120
  )
    return Infinity;
  const a = Array.from(q),
    b = Array.from(candidate);
  const cap = a.length >= 8 ? 2 : 1;
  if (a.length < 4 || Math.abs(a.length - b.length) > cap) return Infinity;
  let prev2 = new Uint8Array(b.length + 1);
  let prev = Uint8Array.from({ length: b.length + 1 }, (_, i) => i);
  let row = new Uint8Array(b.length + 1);
  for (let i = 1; i <= a.length; i++) {
    const first = Math.max(1, i - cap),
      last = Math.min(b.length, i + cap);
    row[first - 1] = i;
    if (last < b.length) row[last + 1] = cap + 1;
    let best = cap + 1;
    for (let j = first; j <= last; j++) {
      let cost = Math.min(
        row[j - 1] + 1,
        prev[j] + 1,
        prev[j - 1] + Number(a[i - 1] !== b[j - 1]),
      );
      if (i >= 2 && j >= 2 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        cost = Math.min(cost, prev2[j - 2] + 1);
      row[j] = cost;
      best = Math.min(best, cost);
    }
    if (best > cap) return Infinity;
    [prev2, prev, row] = [prev, row, prev2];
  }
  return prev[b.length] <= cap ? prev[b.length] : Infinity;
}

function similar(q: string, candidate: string) {
  return Number.isFinite(edits(q, candidate));
}
function contains(parts: Parts, word: string) {
  return (
    parts.words.some(
      (t) => t.startsWith(word) || (word.length >= 3 && t.includes(word)),
    ) ||
    (word.length >= 3 && parts.compact.startsWith(word))
  );
}

function matchName(query: Parts, name: Parts): Match | undefined {
  const { words, compact } = query;
  if (!words.length) return undefined;
  if (
    name.compact === compact ||
    name.words.includes(compact) ||
    words.every((t) => name.words.includes(t))
  )
    return { score: 815, reason: "Name terms" };
  if (name.compact.startsWith(compact))
    return { score: 680, reason: "Name prefix" };
  if (words.every((w) => contains(name, w)))
    return { score: 630, reason: "Partial name" };
  const distance = edits(compact, name.compact);
  if (Number.isFinite(distance))
    return { score: 780 - 20 * distance, reason: "Similar spelling" };
  if (
    (words.length > 1 && name.words.some((t) => similar(compact, t))) ||
    words.every((w) => name.words.some((t) => t === w || similar(w, t)))
  ) {
    return { score: 735, reason: "Similar name terms" };
  }
}

function matchRecord(
  query: Parts,
  name: Parts,
  place: PlaceRecord,
  alias: boolean,
): Match | undefined {
  if (query.text === name.text)
    return alias
      ? { score: 915, reason: "Alternate name" }
      : { score: 975, reason: "Normalized name" };
  const nameNumbers = query.numbers.every((n) => name.numbers.includes(n));
  if (nameNumbers) {
    if (query.text.replaceAll(" ", "") === name.text.replaceAll(" ", ""))
      return {
        score: alias ? 915 : 945,
        reason: alias ? "Alternate name" : "Joined name",
      };
    if (
      query.terms.length === name.terms.length &&
      query.terms.toSorted().join(" ") === name.terms.toSorted().join(" ")
    )
      return { score: 890, reason: "Reordered name" };
  }
  const address = nameNumbers ? undefined : parts(locationTerms(place));
  const pin = place.postcode && query.numbers.includes(place.postcode);
  const extra = query.numbers.filter(
    (n) => !name.numbers.includes(n) && n !== place.postcode,
  );
  let street = false;
  for (const n of extra) {
    if (address && streetNumber(query, address.text, n)) street = true;
    else if (
      query.terms.some(
        (word, i) =>
          word === n &&
          streetWords.has(query.terms[i + 1]) &&
          query.terms[i + 1] !== "layout",
      ) ||
      !hasHouseNumber(place.address, n)
    )
      return undefined;
  }
  if (
    extra.length &&
    !street &&
    name.numbers.some((n) => !query.numbers.includes(n))
  )
    return undefined;

  const hit = matchName(query, name);
  if (hit) {
    if (extra.length && !street && hit.score >= 815)
      return {
        score: name.compact === query.compact ? 865 : 845,
        reason: "Name and house number",
      };
    if (pin) return { score: hit.score, reason: "Name and postcode" };
    if (query.numbers.length && nameNumbers && hit.score >= 815)
      return { score: 870, reason: "Name and number" };
    return alias
      ? { score: hit.score - 20, reason: "Alternate name · " + hit.reason }
      : hit;
  }
  if (!query.words.length)
    return {
      score: nameNumbers ? 605 : 570,
      reason: nameNumbers ? "Name number" : "House number",
    };

  const location = address ?? parts(locationTerms(place));
  const category = parts(
    normalize(place.category + " " + (place.subcategory ?? "")),
  );
  if (
    !query.words.every(
      (w) =>
        contains(name, w) || contains(location, w) || contains(category, w),
    )
  )
    return undefined;
  const nameTerms = query.words.filter((w) => contains(name, w));
  if (nameTerms.length)
    return {
      score: nameTerms.join("") === name.compact ? 800 : 555,
      reason: "Name and place details",
    };
  if (query.words.some((w) => contains(category, w)))
    return { score: 490, reason: "Category" };
  return { score: 450, reason: "Address" };
}

export function rank(place: PlaceRecord, query: string): Match | undefined {
  const raw = query.trim();
  if (!raw) return undefined;
  if (raw === place.name) return { score: 1000, reason: "Exact name" };
  if (
    raw === place.id ||
    raw === place.building ||
    (raw.includes("/") && place.sources.includes(raw)) ||
    (raw.length === 36 && place.sources.includes("place/" + raw))
  )
    return { score: 970, reason: "Identifier" };
  const q = parts(normalize(raw));
  if (!q.text) return undefined;
  if (q.text === place.postcode) return { score: 500, reason: "Postcode" };
  let best = matchRecord(q, parts(normalize(place.name)), place, false);
  for (const alias of place.aliases) {
    const hit = matchRecord(q, parts(normalize(alias)), place, true);
    if (hit && (!best || hit.score > best.score)) best = hit;
  }
  return best;
}
