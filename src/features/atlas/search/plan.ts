import { inCoverage, inDistrict } from "../coverage";
import { normalize } from "./normalize";
import { rank } from "./rank";
import type {
  PlaceRecord,
  SearchPlace,
  SearchRequest,
  SearchPage,
} from "./contracts";

function score(place: PlaceRecord, request: SearchRequest, query: string) {
  const { x, y } = place;
  const distance = Math.hypot(x - request.x, y - request.y);
  const match = query
    ? rank(place, query)
    : { score: 0, reason: request.building ? "Same building" : "Distance" };
  if (!match) return;
  const inScene = inCoverage(x, y);
  // Geographic and source evidence break ties within a relevance band.
  const nearby =
    12 / (1 + distance / 600) +
    (inDistrict(x, y) &&
    inDistrict(request.x, request.y) &&
    (request.scope ?? "auto") === "auto"
      ? 3
      : 0);
  const quality =
    (place.confidence ?? 0) +
    Number(Boolean(place.address)) +
    Number(Boolean(place.building));
  const bonus = query
    ? nearby + quality - (place.status === "permanently_closed" ? 4 : 0)
    : 0;
  return {
    ...place,
    inScene,
    distance: Math.round(distance),
    reason: match.reason,
    score: Math.round((match.score + bonus) * 100) / 100,
  };
}
function compare(a: SearchPlace, b: SearchPlace) {
  return (
    b.score - a.score || a.distance - b.distance || a.id.localeCompare(b.id)
  );
}

// Use a bounded camera neighbourhood when there is no HSR district preference.
// This filter applies to the first prefix pass only, never to exact names.
export function regionalBox({ x, y, scope }: SearchRequest) {
  if (scope === "district" || inDistrict(x, y)) return;
  return [x - 1000, y - 1000, x + 1000, y + 1000];
}

// Both engines follow the same query plan. SQLite executes each step directly,
// while the Web Worker waits for the matching postings before resuming.
type CandidateIndex = {
  records: Map<string, PlaceRecord>;
  map(): void | Promise<void>;
  identity(id: string): void | Promise<void>;
  exact(text: string, raw: string): void | Promise<void>;
  prefix(text: string, local: boolean): void | Promise<void>;
  fuzzy(text: string): void | Promise<void>;
};
export function* plan(input: SearchRequest, index: CandidateIndex) {
  const { q, offset = 0, limit = 10, scope = "auto" } = input;

  const hits: SearchPlace[] = [];
  const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(q);
  const reference =
    /^(?:road-|geometry-)[a-f0-9]{24}$|^(?:place|building|land_use|water|segment|OpenStreetMap|meta|Foursquare|Microsoft|AllThePlaces|DAC|Uberall|PinMeTo|OpenTravel)\/[\w.@-]+$/.test(
      q,
    );
  function* retrieve(raw: string, alternatives = false) {
    const text = normalize(raw);
    const seen = new Set<string>();
    function rankNew() {
      for (const place of index.records.values()) {
        if (seen.has(place.id)) continue;
        seen.add(place.id);
        const hit = score(place, input, raw);
        if (hit && (!alternatives || hit.score >= 600)) hits.push(hit);
      }
    }
    if (!text) {
      yield index.map();
      rankNew();
      return;
    }
    if (uuid) yield index.identity(raw);
    else yield index.exact(text, raw);
    if (uuid || reference) {
      rankNew();
      return;
    }
    const local = scope === "district" || scope === "auto" || scope === "city";
    yield index.prefix(text, local);
    rankNew();
    if (
      local &&
      (scope === "city" ||
        (scope === "auto" &&
          (hits.length < 16 || !hits.some((h) => h.score >= 620))))
    ) {
      yield index.prefix(text, false);
      rankNew();
    }
    if (text.length >= 4 && !hits.some((h) => h.score >= 620)) {
      yield index.fuzzy(text);
      rankNew();
    }
  }
  yield* retrieve(uuid ? q.toLowerCase() : q);
  const plain = normalize(q)
    .replace(/\p{N}+/gu, " ")
    .trim()
    .replace(/ +/g, " ");
  const fallback =
    !uuid &&
    !reference &&
    !hits.length &&
    plain.length >= 3 &&
    plain !== normalize(q);
  if (fallback) yield* retrieve(plain, true);
  hits.sort(compare);
  const end = offset + limit;
  const page: SearchPage = {
    items: hits.slice(offset, end),
    next: hits.length > end && end <= 500 ? end : null,
    ...(fallback ? { fallback: "number" } : {}),
  };
  return page;
}
