import type { SearchPlace } from "../search/contracts";

type PlaceLabelProps = { place: SearchPlace };
export function PlaceLabel({ place }: PlaceLabelProps) {
  const category = place.category
    .replaceAll("_", " ")
    .replace(/\b[a-z]/g, (initial) => initial.toUpperCase());
  const street = place.address.replace(/^(\d+),\s+\1(?=[,\s])/, "$1");
  const address = [street, place.locality, place.postcode]
    .filter(
      (part, index, parts) =>
        part &&
        !parts
          .slice(0, index)
          .some((text) => text?.toLowerCase().includes(part.toLowerCase())),
    )
    .join(", ");
  return (
    <>
      <span className="block text-xs text-mist">{category || "Place"}</span>
      {address && <span className="block text-xs text-mist">{address}</span>}
    </>
  );
}
