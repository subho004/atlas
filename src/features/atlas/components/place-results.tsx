import { useEffect, useRef, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { findPlaces } from "../search/client";
import type { SearchRequest, SearchPage } from "../search/contracts";
import { PlaceResult } from "./place-result";

type PlaceResultsProps = { input: SearchRequest; widen: () => void };
export function PlaceResults({ input, widen }: PlaceResultsProps) {
  const [page, setPage] = useState<SearchPage>();
  const [offset, setOffset] = useState<number | null>(0);
  const [failed, setFailed] = useState(false);
  const list = useRef<HTMLUListElement>(null);
  const firstNew = useRef<number>(0);
  useEffect(() => {
    if (firstNew.current && document.activeElement === document.body) {
      list.current?.children[firstNew.current]
        ?.querySelector("button")
        ?.focus({ preventScroll: true });
    }
    firstNew.current = 0;
  }, [page]);
  useEffect(() => {
    if (offset === null) return;
    const controller = new AbortController();
    const { signal } = controller;
    const timer = window.setTimeout(
      async () => {
        try {
          const result = await findPlaces(
            { ...input, offset, limit: 10 },
            signal,
          );
          if (signal.aborted) return;
          setPage((previous) =>
            previous
              ? {
                  items: [...previous.items, ...result.items],
                  next: result.next,
                  fallback: previous.fallback ?? result.fallback,
                }
              : result,
          );
        } catch {
          if (!signal.aborted) setFailed(true);
        } finally {
          if (!signal.aborted) setOffset(null);
        }
      },
      offset === 0 && input.q ? 160 : 0,
    );
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [input, offset]);
  const busy = offset !== null;
  const empty = page?.items.length === 0;
  return (
    <section
      aria-label="Place results"
      aria-busy={busy}
      className="grid grid-cols-1 gap-2 text-xs"
    >
      {page?.fallback === "number" && (
        <div className="rounded-lg border border-sun/30 bg-sun/10 px-3 py-2">
          <strong className="block text-sun">No verified number match</strong>
          {empty
            ? "Try the name without the number."
            : "Showing name matches only. Check the address before visiting."}
        </div>
      )}
      {page && !empty && (
        <>
          <span role="status" className="sr-only">
            {page.items.length} places shown
            {page.fallback ? ". No verified number match" : ""}
          </span>
          <ul ref={list} className="divide-y divide-white/10">
            {page.items.map((place) => (
              <li key={place.id}>
                <PlaceResult
                  query={input.q}
                  place={place}
                  nameOnly={page.fallback === "number"}
                />
              </li>
            ))}
          </ul>
        </>
      )}
      {busy ? (
        <p role="status" className="flex items-center gap-2 text-mist">
          <LoaderCircle
            size={14}
            aria-hidden
            className="motion-safe:animate-spin"
          />
          Searching…
        </p>
      ) : failed ? (
        <div className="flex items-center justify-between gap-2">
          <p role="alert">Place search is unavailable.</p>
          <button
            className="tool px-2 text-sun"
            onClick={() => {
              setFailed(false);
              setOffset(page?.next ?? 0);
            }}
          >
            Retry
          </button>
        </div>
      ) : empty ? (
        <>
          <p role="status" className="text-mist">
            No matching places{input.scope === "nearby" ? " within 500 m" : ""}.
          </p>
          {input.q && input.scope !== "city" && (
            <button className="tool text-sun" onClick={widen}>
              Search Bengaluru
            </button>
          )}
        </>
      ) : (
        page?.next != null && (
          <button
            className="tool bg-white/5 text-sun"
            onClick={() => {
              firstNew.current = page.items.length;
              setOffset(page.next);
            }}
          >
            Show more
          </button>
        )
      )}
    </section>
  );
}
