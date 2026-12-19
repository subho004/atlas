import { useState } from "react";
import { Heart, Search, SlidersHorizontal } from "lucide-react";
import { filterChannels, categories } from "../../radio/catalogue";
import type { Receiver, RadioState } from "../../radio/receiver";
import { StationArt } from "./station-art";

type DirectoryProps = { radio: Receiver; state: RadioState };
export function StationDirectory({ radio, state }: DirectoryProps) {
  const [query, setQuery] = useState("");
  const [only, setOnly] = useState(false);
  const [filtering, setFiltering] = useState(false);
  const [filter, setFilter] = useState<Record<string, string>>({});
  const items = filterChannels(query, state.favourites, only, state.stations);
  const stations = items.filter((a) =>
    Object.entries(filter).every(
      ([key, v]) => !v || a[key as keyof typeof a] === v,
    ),
  );
  return (
    <div className="grid gap-2">
      <div className="flex gap-1">
        <label className="flex min-w-0 flex-1 items-center gap-2 rounded-lg bg-black/25 px-2">
          <Search size={14} className="text-mist" />
          <input
            aria-label="Search stations"
            type="search"
            placeholder="Station, artist or genre"
            value={query}
            onChange={(e) => setQuery(e.currentTarget.value)}
            className="w-full min-w-0 py-2"
          />
        </label>
        <button
          className="tool"
          title="Filter stations"
          aria-label="Filter stations"
          aria-expanded={filtering}
          onClick={() => setFiltering(!filtering)}
        >
          <SlidersHorizontal
            className={
              Object.values(filter).some(Boolean) ? "text-sun" : "text-mist"
            }
            size={15}
          />
        </button>
        <button
          className="tool"
          title="Favourites only"
          aria-pressed={only}
          aria-label="Favourites only"
          onClick={() => setOnly(!only)}
        >
          <Heart size={15} />
        </button>
      </div>
      {filtering && (
        <div className="grid grid-cols-2 gap-1">
          {(["genre", "country", "language", "provider"] as const).map((k) => (
            <label key={k} className="grid gap-1 text-mist">
              <span className="capitalize">
                {k === "provider" ? "Category" : k}
              </span>
              <select
                className="field min-h-9 px-1"
                value={filter[k] ?? ""}
                onChange={(e) =>
                  setFilter({ ...filter, [k]: e.currentTarget.value })
                }
              >
                <option value="">All</option>
                {[...new Set(state.stations.map((s) => s[k]))].map((v) => (
                  <option key={v} value={v}>
                    {k === "provider"
                      ? categories[v as keyof typeof categories]
                      : v}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
      )}
      <ul className="divide-y divide-white/10">
        {stations.map((a) => {
          const liked = state.favourites.includes(a.id);
          return (
            <li key={a.id} className="flex items-center gap-2 py-0.5">
              <button
                aria-current={state.current === a || undefined}
                aria-label={"Tune to " + a.station}
                onClick={() => radio.select(a)}
                className="flex min-w-0 flex-1 items-center gap-3 py-1 text-left hover:text-sun aria-current:text-sun"
              >
                <span className="size-8 shrink-0 overflow-hidden rounded-lg">
                  <StationArt id={a.id} />
                </span>
                <span className="truncate font-semibold">
                  {a.station}
                  <span className="block truncate text-[11px] font-normal text-mist">
                    {a.genre} · {a.country}
                  </span>
                </span>
              </button>
              <button
                className="tool"
                aria-label={"Favourite " + a.station}
                aria-pressed={liked}
                onClick={() => radio.favourite(a.id)}
              >
                <Heart size={15} fill={liked ? "currentColor" : "none"} />
              </button>
            </li>
          );
        })}
      </ul>
      {!stations.length && (
        <p className="py-2 text-center text-mist">
          {only ? "No matching favourites." : "No matching stations."}{" "}
          <button
            className="text-sun underline"
            onClick={() => {
              setQuery("");
              setOnly(false);
              setFilter({});
            }}
          >
            Show all
          </button>
        </p>
      )}
    </div>
  );
}
