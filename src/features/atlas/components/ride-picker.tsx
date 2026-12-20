import { useEffect, useRef, useState, type ReactNode } from "react";
import { MapPinned, Route } from "lucide-react";
import { patch, useAtlas } from "../store";
import type { Place } from "../data";
import { Destination } from "./destination";

export function RidePicker({ children }: { children: ReactNode }) {
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const request = useRef<symbol | undefined>(undefined);
  useEffect(
    () => () => {
      request.current = undefined;
    },
    [],
  );
  const [passenger] = useState(() => useAtlas.getState().ride?.riding);
  const vehicle = useAtlas((s) => s.ride?.vehicle);
  const active = useAtlas((s) => s.ride?.riding);
  const source = useAtlas((s) => s.ride?.source);
  const suggested = useAtlas((s) => s.ride?.suggested);
  if (!active && !passenger) return children;
  async function choose({ x, y, name }: Place) {
    if (request.current) return;
    const ride = useAtlas.getState().ride;
    if (!ride?.riding || !ride.routeTo) {
      setError("Ride ended. Reopen Places to explore on foot.");
      return;
    }
    const ticket = (request.current = Symbol());
    setError("");
    setPending(true);
    try {
      const result = ride.routeTo(x, y, name);
      const problem = typeof result === "object" ? await result : result;
      if (request.current !== ticket) return;
      const current = useAtlas.getState();
      if (!current.ride?.riding || current.ride.routeTo !== ride.routeTo) {
        setError("Ride ended. Reopen Places to explore on foot.");
        return;
      }
      if (problem) setError(problem);
      else if (current.panel === "Places")
        patch({ panel: null, selectedPlace: undefined, selection: "" });
    } catch {
      if (request.current === ticket)
        setError("Route unavailable. Try again or choose another street.");
    } finally {
      if (request.current === ticket) {
        request.current = undefined;
        setPending(false);
      }
    }
  }
  return (
    <Destination value={choose}>
      <div className="rounded-xl bg-sun/10 p-3 text-xs">
        <h3 className="flex items-center gap-2 font-semibold text-sun">
          <MapPinned size={16} />
          Choose a destination
        </h3>
        <p className="mt-1.5 text-mist">
          Tap a street or search for a place. Your{" "}
          {vehicle === "auto" ? "auto" : "driver"} will stop at the nearest
          reachable road.
        </p>
        {suggested && (
          <button
            className="mt-2 tool w-full justify-start bg-white/5 px-2"
            disabled={pending}
            aria-label="Short ride"
            onClick={() => choose(suggested)}
          >
            <Route size={14} className="shrink-0 text-sun" />
            Short ride
            <span className="ml-auto truncate text-mist">
              {source
                ? Math.round(
                    Math.hypot(source.x - suggested.x, source.y - suggested.y),
                  ) + " m away"
                : "Nearby"}
            </span>
          </button>
        )}
      </div>
      {pending && (
        <p
          role="status"
          className="sticky top-12 z-10 rounded-xl bg-ink p-3 text-xs text-sun"
        >
          Planning route…
        </p>
      )}
      {error && (
        <p
          role="alert"
          className="sticky top-12 z-10 rounded-xl border border-sun/30 bg-ink px-3 py-2 text-xs text-sun"
        >
          {error}
        </p>
      )}
      <fieldset disabled={pending} className="grid min-w-0 gap-3">
        {children}
      </fieldset>
    </Destination>
  );
}
