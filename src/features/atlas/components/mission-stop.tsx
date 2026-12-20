import { useEffect, useState } from "react";
import { inCoverage } from "../coverage";
import type { Stop } from "../missions/custom";
import { findPlaces } from "../search/client";
import type { SearchPage } from "../search/contracts";
import { useAtlas } from "../store";

type MissionStopProps = { onAdd: (stop: Stop) => void };
export function MissionStop({ onAdd }: MissionStopProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchPage>();
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const q = query.trim();
  useEffect(() => {
    if (q.length < 2) return;
    const controller = new AbortController();
    const { signal } = controller;
    const timer = window.setTimeout(async () => {
      try {
        const { x, y } = useAtlas.getState();
        const page = await findPlaces(
          { x, y, q, scope: "city", limit: 10 },
          signal,
        );
        if (!signal.aborted) setResults(page);
      } catch {
        if (!signal.aborted) setFailed(true);
      }
    }, 180);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [q, retry]);

  function change(value: string) {
    if (q !== value.trim()) {
      setResults(undefined);
      setFailed(false);
    }
    setQuery(value);
  }
  const available = results?.items.filter(
    (p) =>
      p.inScene &&
      inCoverage(p.x, p.y) &&
      p.name.length <= 240 &&
      p.id.length <= 180,
  );
  return (
    <section className="grid gap-2">
      <input
        type="search"
        aria-label="Find a place"
        placeholder="Find a place in Bengaluru"
        className="field w-full"
        maxLength={200}
        value={query}
        onChange={(e) => change(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.preventDefault();
        }}
      />
      {q.length >= 2 &&
        (failed ? (
          <div role="alert" className="flex items-center justify-between">
            Place search unavailable.
            <button
              type="button"
              className="tool px-2 text-sun"
              onClick={() => {
                setFailed(false);
                setRetry(retry + 1);
              }}
            >
              Retry
            </button>
          </div>
        ) : !available ? (
          <p role="status">Searching…</p>
        ) : !available.length ? (
          <p role="status">No matches in the playable area.</p>
        ) : (
          <>
            {results?.fallback && (
              <p className="text-sun">
                No verified number match. Check the address.
              </p>
            )}
            <ul className="max-h-52 divide-y divide-white/10 overflow-auto">
              {available.map(
                ({ id, x, y, name, address, locality, category }) => (
                  <li key={id}>
                    <button
                      type="button"
                      className="grid w-full gap-1 rounded-lg p-2 text-left hover:bg-white/10"
                      onClick={() => {
                        onAdd({
                          id,
                          x,
                          y,
                          name,
                          query: q,
                          action: "visit",
                          instructions: "",
                        });
                        change("");
                      }}
                    >
                      <span className="text-snow">
                        <span className="text-sun">Add</span> {name}
                      </span>
                      <span className="text-mist">
                        {address || locality || category}
                      </span>
                    </button>
                  </li>
                ),
              )}
            </ul>
          </>
        ))}
    </section>
  );
}
