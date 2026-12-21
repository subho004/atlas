import { emit } from "./events";
import type { SearchPlace } from "../search/contracts";
import { normalize } from "../search/normalize";

function searchTags(place: SearchPlace) {
  const tags: string[] = [];
  const kind = place.category + " " + (place.subcategory ?? "");
  if (/^(Exact name|Normalized name)$/.test(place.reason)) tags.push("exact");
  if (/Name prefix|Partial name/.test(place.reason)) tags.push("partial");
  if (/Joined name/.test(place.reason)) tags.push("joined");
  if (/Similar spelling/.test(place.reason)) tags.push("typo");
  if (/house number|Address|House number/.test(place.reason))
    tags.push("address");
  if (/restaurant|cafe/.test(kind)) tags.push("restaurant");
  if (/shop|store/.test(kind)) tags.push("shop");
  if (/office_and_professional|coworking|^office /.test(kind))
    tags.push("office");
  if (place.building) tags.push("building");
  if (
    place.sources.some((x) => x.startsWith("building/")) &&
    place.sources.some((x) => x.startsWith("place/"))
  )
    tags.push("sources");
  return tags;
}

type Point = { x: number; y: number };
let toward:
  (Point & { id: string; number: boolean; expires: number }) | undefined;
export function expectArrival(place: SearchPlace, end: Point, query = "") {
  const numbers = normalize(place.name).match(/\d+/g);
  const number = normalize(query)
    .split(" ")
    .some((token) => numbers?.includes(token));
  toward = { number, ...end, id: place.id, expires: performance.now() + 10000 };
}
export function arrive(position: Point, selected?: SearchPlace) {
  if (!toward) return;
  if (
    !selected?.inScene ||
    toward.id !== selected.id ||
    performance.now() > toward.expires
  ) {
    toward = undefined;
    return;
  }
  if (Math.hypot(position.x - toward.x, position.y - toward.y) < 3) {
    const tags = searchTags(selected);
    tags.push("site/" + selected.id);
    if (toward.number) tags.push("number");
    toward = undefined;
    emit("search", { value: selected.name, tags });
  }
}
