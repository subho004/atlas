import { inDistrict } from "../coverage";
import { Destination } from "./destination";
import { expectArrival } from "../missions/arrival";
import { useContext, useId, useRef, useEffect, useState } from "react";
import { MapPin, Map } from "lucide-react";
import type { SearchPlace } from "../search/contracts";
import { useAtlas, patch, switchMode } from "../store";
import { PlaceLabel } from "./place-label";

type PlaceResultProps = {
  place: SearchPlace;
  nameOnly: boolean;
  query?: string;
};
export function PlaceResult({ place, nameOnly, query }: PlaceResultProps) {
  const description = useId();
  const choose = useContext(Destination);
  const auto = useAtlas((s) => s.ride?.vehicle === "auto");
  const district = inDistrict(place.x, place.y);
  const loading = useRef<AbortController | undefined>(undefined);
  const [message, setMessage] = useState("");
  useEffect(() => () => loading.current?.abort(), []);
  async function visit() {
    if (choose) {
      if (place.inScene && (district || auto)) choose(place);
      return;
    }
    const { nav, walk, switching } = useAtlas.getState();
    if (switching) return;
    if (place.inScene && nav?.destination) {
      const controller = (loading.current = new AbortController());
      if (!district) setMessage("Loading terrain…");
      try {
        await nav.destination.prepare(place.x, place.y, controller.signal);
      } catch (error) {
        if (!controller.signal.aborted)
          setMessage(
            error instanceof Error && error.name === "AbortError"
              ? ""
              : "Could not load terrain. Select to retry.",
          );
        return;
      }
      if (controller.signal.aborted || nav !== useAtlas.getState().nav) return;
      setMessage("");
    }
    if (place.inScene && !district && walk) {
      await switchMode(false);
      const current = useAtlas.getState();
      if (current.nav !== nav || current.walk) return;
    }
    let selection = "";
    if (place.inScene) {
      try {
        const end = nav?.go(place.x, place.y, 0, 0, true);
        if (end && query?.trim() && !nameOnly) expectArrival(place, end, query);
      } catch {
        selection = "No safe landing nearby. Switch to Fly to visit.";
      }
    }
    patch({
      panel: null,
      selection,
      selectedPlace: nameOnly
        ? { ...place, reason: "Related name only · number unverified" }
        : place,
      lastPlace: place.name,
    });
  }
  const Icon = place.inScene ? MapPin : Map;
  const distance =
    place.distance < 1000
      ? Math.round(place.distance) + " m"
      : (place.distance / 1000).toFixed(1) + " km";
  return (
    <button
      disabled={!!choose && (!place.inScene || (!district && !auto))}
      data-place-id={place.id}
      data-hit={nameOnly ? "alternative" : "place"}
      aria-label={place.name}
      aria-describedby={description}
      className="tool w-full scroll-mt-16 items-start justify-start gap-2 px-1 py-2.5 text-left hover:bg-white/5"
      onClick={visit}
    >
      <Icon size={15} aria-hidden className="mt-0.5 text-sun" />
      <span className="min-w-0 grow wrap-anywhere">
        <span className="block text-sm font-semibold">{place.name}</span>
        <span id={description} className="block font-normal">
          <PlaceLabel place={place} />
          {message && (
            <span role="status" className="block text-sun">
              {message}
            </span>
          )}
          <span className="sr-only">
            {distance}
            {nameOnly ? ". Name match only. Number unverified." : ""}
          </span>
          {place.inScene && !district && (
            <span className="text-sun">
              {choose
                ? auto
                  ? "Check auto route"
                  : "Outside ride area"
                : "Fly to area"}
            </span>
          )}
          {!place.inScene && (
            <span className="text-sun">Outside 3D coverage</span>
          )}
        </span>
      </span>
      <span aria-hidden className="shrink-0 font-normal text-mist tabular-nums">
        {distance}
      </span>
    </button>
  );
}
