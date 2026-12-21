import { CurrentLocation } from "./current-location";
import { RegionSelector } from "./region-selector";
import { RidePicker } from "./ride-picker";
import { type KeyboardEvent, memo, useMemo, useState } from "react";
import { MapPin, Search, X } from "lucide-react";
import type { SearchRequest } from "../search/contracts";
import { useAtlas } from "../store";
import { DistrictMap } from "./district-map";
import { PlaceResults } from "./place-results";
import { PlaceShortcuts } from "./place-shortcuts";

type Scope = NonNullable<SearchRequest["scope"]>;
function navigate(event: KeyboardEvent<HTMLDivElement>) {
  if (
    event.nativeEvent.isComposing ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey
  )
    return;
  if (
    event.key !== "Enter" &&
    event.key !== "ArrowUp" &&
    event.key !== "ArrowDown"
  )
    return;
  const target = event.target;
  const selector =
    "input,button[data-hit]:enabled,button[data-tour],[data-regions] button:enabled";
  if (!(target instanceof HTMLElement) || !target.matches(selector)) return;
  const targets = Array.from(
    event.currentTarget.querySelectorAll<HTMLElement>(selector),
  );
  if (event.key === "Enter" && target === targets[0]) {
    event.preventDefault();
    const first =
      targets.find(
        (t) => t.dataset.hit === "place" && !t.closest("[data-regions]"),
      ) ?? targets[1];
    if (first?.dataset.hit === "place") first.click();
    else first?.focus();
  } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
    const next =
      targets[targets.indexOf(target) + (event.key === "ArrowUp" ? -1 : 1)];
    if (next) {
      event.preventDefault();
      next.focus();
    }
  }
}

export const Places = memo(function Places() {
  // Keep the camera context fixed across telemetry updates and pagination.
  const [origin] = useState(() => {
    const { x, y, viewBounds } = useAtlas.getState();
    return { x, y, viewBounds };
  });
  const riding = useAtlas((s) => s.ride?.riding);
  const [query, setQuery] = useState("");
  const [scope, setScope] = useState<Scope>("auto");
  const [picking, setPicking] = useState(false);
  const [point, setPoint] = useState<{ x: number; y: number }>();
  const q = query.trim();
  const input = useMemo<SearchRequest>(
    () => ({
      q,
      scope,
      x: point?.x ?? origin.x,
      y: point?.y ?? origin.y,
      bounds: scope === "view" ? origin.viewBounds : undefined,
    }),
    [q, scope, point, origin],
  );
  function changeArea(next: Scope) {
    setScope(next);
    setPoint(undefined);
    setPicking(false);
  }
  function explore(x: number, y: number) {
    setPoint({ x, y });
    setScope("nearby");
    setPicking(false);
  }
  const showMap = !q && scope !== "nearby";
  return (
    <div className="grid min-w-0 grid-cols-1 gap-3" onKeyDown={navigate}>
      <RidePicker>
        <label className="relative flex items-center">
          <Search
            size={16}
            className="pointer-events-none absolute left-3 text-mist"
            aria-hidden
          />
          <span className="sr-only" id="place-search-help">
            Use the up and down arrows to browse results. Press Enter to open a
            place.
          </span>
          <input
            aria-describedby="place-search-help"
            type="search"
            className="field w-full pl-9 text-base sm:text-sm"
            aria-label="Search Bengaluru places"
            placeholder="Places, streets or addresses"
            maxLength={200}
            enterKeyHint="search"
            autoComplete="off"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPicking(false);
            }}
          />
        </label>
        <div className="flex items-center justify-between gap-1 text-xs">
          <label className="grid min-w-0">
            <span className="sr-only">Search area</span>
            <select
              className="min-h-8 min-w-0 rounded-lg border border-white/15 bg-ink px-2 text-snow pointer-coarse:min-h-11"
              value={scope}
              onChange={(e) => changeArea(e.target.value as Scope)}
            >
              <option value="auto">Nearby first</option>
              <option value="view" disabled={!origin.viewBounds}>
                Visible map
              </option>
              <option value="nearby">
                {point ? "Map point · 500 m" : "Near me · 500 m"}
              </option>
              <option value="district">HSR Layout</option>
              <option value="city">Bengaluru</option>
            </select>
          </label>
          {showMap && (
            <button
              aria-label="Find places on map"
              aria-pressed={picking}
              className="tool px-2"
              onClick={() => setPicking(!picking)}
            >
              <MapPin size={15} aria-hidden />
              Find on map
            </button>
          )}
          {point && (
            <button
              className="tool px-1"
              aria-label="Clear map point"
              onClick={() => changeArea("auto")}
            >
              <X size={14} aria-hidden />
              Clear point
            </button>
          )}
        </div>
        {showMap && !picking && <CurrentLocation detailed />}
        {!riding &&
          !picking &&
          (scope === "auto" || scope === "city") &&
          q.length !== 1 && <RegionSelector query={q} />}
        {showMap ? (
          <>
            {picking && (
              <p className="text-xs text-mist" role="status">
                Choose a point to see places within 500 m.
              </p>
            )}
            <DistrictMap large onExplore={picking ? explore : undefined} />
          </>
        ) : q.length === 1 ? (
          <p role="status" className="text-xs text-mist">
            Type at least two characters.
          </p>
        ) : (
          <PlaceResults
            key={JSON.stringify(input)}
            input={input}
            widen={() => changeArea("city")}
          />
        )}
        {(showMap || (q.length >= 2 && scope === "auto")) && (
          <PlaceShortcuts query={q} />
        )}
      </RidePicker>
    </div>
  );
});
