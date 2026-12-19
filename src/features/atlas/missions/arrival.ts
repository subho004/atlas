import { emit } from "./events";
import type { SearchPlace } from "../search/contracts";
type Point = { x: number; y: number };
let toward: (Point & { id: string; expires: number }) | undefined;
export function expectArrival(place: SearchPlace, end: Point) {
  toward = { ...end, id: place.id, expires: performance.now() + 10000 };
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
    toward = undefined;
    emit("search", { value: selected.name });
  }
}
