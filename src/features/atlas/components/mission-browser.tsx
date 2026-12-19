import { useState } from "react";
import { useAtlas } from "../store";
import { ist } from "../climate";
import { useMissions } from "../missions/engine";
import { area, daily, nearby, recommend } from "../missions/discovery";
import { registry } from "../missions/session";
import { features, type Mission } from "../missions/types";
import { MissionsCard } from "./missions-card";

type MissionBrowserProps = { pool: Mission[] };
export function MissionBrowser({ pool }: MissionBrowserProps) {
  const [filter, setFilter] = useState("Unlocked");
  const [category, setCategory] = useState("");
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(8);
  const [origin] = useState(() => {
    const { x, y, walk, ride } = useAtlas.getState();
    return {
      x,
      y,
      walk,
      riding: !!ride?.riding,
      day: ist(Date.now()).slice(0, 10),
    };
  });
  const state = useMissions();
  const previous = registry.get(state.completed.at(-1) ?? "")?.category;
  const categories = [...new Set(pool.map((m) => m.category))].sort();
  const matches = pool.filter(
    (m) =>
      (!category || category === m.category) &&
      [
        m.title,
        m.badge,
        m.description,
        area(m)?.name,
        ...m.steps.map((s) => s.text),
      ]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  function results() {
    switch (filter) {
      case "Recommended":
        return recommend(matches, {
          ...origin,
          features: state.features,
          shown: state.shown,
          previous,
        }).slice(0, 8);
      case "Nearby":
        return matches
          .filter((m) => nearby(m, origin) <= 750)
          .sort((a, b) => nearby(a, origin) - nearby(b, origin));
      case "Today":
        return daily(pool, origin.day).filter((m) => matches.includes(m));
      case "Short":
        return matches.filter((m) => m.minutes <= 2);
      case "Long":
        return matches.filter((m) => m.minutes >= 4);
      case "Combined":
        return matches.filter((m) => m.requires.length >= 3);
      case "Unlocked":
        return matches;
      default:
        return matches.filter((m) => m.requires.some((f) => f === filter));
    }
  }
  const shown = results();
  return (
    <section className="grid gap-2">
      <div className="flex items-center justify-between text-xs text-mist">
        <h3 className="text-sm font-semibold text-snow">
          Available · {pool.length}
        </h3>
        <span aria-live="polite">{shown.length} matches</span>
      </div>
      <input
        aria-label="Find a mission"
        className="field w-full text-xs"
        placeholder="Search missions, places or badges"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setLimit(8);
        }}
      />
      <div className="grid grid-cols-2 gap-2">
        <select
          aria-label="Mission collection"
          className="field min-w-0 text-xs"
          value={filter}
          onChange={(e) => {
            setFilter(e.target.value);
            setLimit(8);
          }}
        >
          <option>Unlocked</option>
          <option>Recommended</option>
          <option>Nearby</option>
          <option value="Today">Today’s picks</option>
          <option value="Short">Up to 2 min</option>
          <option value="Long">4+ min</option>
          <option value="Combined">3+ features</option>
          <optgroup label="By feature">
            {Object.entries(features).map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </optgroup>
        </select>
        <select
          aria-label="Mission category"
          className="field min-w-0 text-xs"
          value={category}
          onChange={(e) => {
            setCategory(e.target.value);
            setLimit(8);
          }}
        >
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </div>
      {filter === "Today" && (
        <p className="text-xs text-mist">
          A different mix each day in Bengaluru.
        </p>
      )}
      {filter === "Nearby" && (
        <p className="text-xs text-mist">
          Stops and suggested viewpoints within 750 m.
        </p>
      )}
      {!shown.length && (
        <button
          className="tool text-sun"
          onClick={() => {
            setQuery("");
            setFilter("Unlocked");
            setCategory("");
          }}
        >
          No matches · Clear filters
        </button>
      )}
      <div className="divide-y divide-white/10">
        {shown.slice(0, limit).map((m) => (
          <MissionsCard key={m.id} mission={m} />
        ))}
      </div>
      {shown.length > limit && (
        <button
          className="tool w-full bg-white/5"
          onClick={() => setLimit((n) => n + 8)}
        >
          Show more missions
        </button>
      )}
    </section>
  );
}
