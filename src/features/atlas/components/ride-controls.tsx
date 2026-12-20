import { Route, X, CarFront, LogOut, OctagonPause } from "lucide-react";
import { useEffect, useState, useRef } from "react";
import { patch, useAtlas } from "../store";

export function RideControls() {
  const ride = useAtlas((s) => s.ride);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const requesting = useRef(false);
  useEffect(
    () => () => {
      requesting.current = false;
    },
    [],
  );
  const hail = ride?.hail ?? !ride?.available;
  async function boardAuto() {
    if (!ride?.enterAuto || requesting.current) return;
    if (!hail) return ride.enterAuto();
    if (document.pointerLockElement) document.exitPointerLock();
    requesting.current = true;
    setError("");
    setPending(true);
    try {
      const problem = await ride.enterAuto();
      if (!requesting.current) return;
      if (problem) {
        setError(problem);
        return;
      }
      const current = useAtlas.getState();
      if (
        current.ride?.riding &&
        current.ride.vehicle === "auto" &&
        !current.panel
      )
        patch({ panel: "Places" });
    } catch {
      if (requesting.current)
        setError("Could not reach an auto. Try again near a street.");
    } finally {
      if (requesting.current) setPending(false);
      requesting.current = false;
    }
  }
  const brake = ride?.brake;
  useEffect(() => {
    const cancel = () => brake?.(false);
    window.addEventListener("blur", cancel);
    return () => {
      cancel();
      window.removeEventListener("blur", cancel);
    };
  }, [brake]);
  if (
    !ride ||
    (!ride.riding && !ride.available && !ride.enterAuto && !pending && !error)
  )
    return null;
  const stop = ride.destination;
  const label =
    ride.vehicle === "auto" ? "Auto" : ride.vehicle === "car" ? "Car" : "Ride";
  return (
    <div
      data-riding={ride.riding}
      className="pointer-events-auto absolute top-15 right-0 flex gap-1 surface p-1 max-sm:flex-col max-sm:data-[riding=true]:top-30 max-sm:data-[riding=true]:left-0 max-sm:data-[riding=true]:flex-row sm:top-14 sm:max-w-72"
    >
      {ride.riding && ride.routeTo && (
        <>
          <button
            aria-label="Choose destination"
            title={stop?.name ?? "Choose destination (M)"}
            className="tool min-w-0 flex-1 justify-start px-2 text-left text-sun"
            onClick={() => {
              if (document.pointerLockElement) document.exitPointerLock();
              patch({ panel: "Places" });
            }}
          >
            <Route size={16} className="shrink-0" />
            <span className="min-w-0">
              <span className="block truncate">
                {stop?.name ?? "Destination"}
              </span>
              <span className="block truncate text-[11px] font-normal text-mist tabular-nums">
                {stop
                  ? (stop.arrived
                      ? "Arrived"
                      : stop.remaining >= 1000
                        ? (stop.remaining / 1000).toFixed(1) + " km left"
                        : Math.ceil(stop.remaining) + " m left") +
                    (stop.offset > 5
                      ? " · ~" + Math.round(stop.offset) + " m walk"
                      : "")
                  : label + " · Map or search (M)"}
              </span>
            </span>
          </button>
          {stop && (
            <button
              className="tool"
              aria-label="Cancel route"
              title="Cancel route"
              onClick={ride.cancelRoute}
            >
              <X size={15} />
            </button>
          )}
        </>
      )}
      {(ride.riding || (ride.available && !pending)) && (
        <button
          className="tool px-1.5 max-sm:flex-col max-sm:gap-0"
          aria-label={ride.riding ? "Exit vehicle" : "Enter vehicle"}
          title={
            ride.riding ? "Exit vehicle (J)" : "Ride nearby car or auto (J)"
          }
          onClick={ride.riding ? ride.exit : ride.enter}
        >
          {ride.riding ? (
            <LogOut size={17} className="text-sun" />
          ) : (
            <CarFront size={17} className="text-sun" />
          )}
          <span className="max-sm:text-[11px]">
            {ride.riding ? "Exit" : label}
          </span>
        </button>
      )}
      {ride.riding && ride.notice && (
        <p
          role="status"
          className="absolute top-full right-0 mt-1 w-56 surface p-2 text-sun"
        >
          {ride.notice}
        </p>
      )}
      {!ride.riding && error && (
        <p
          role="alert"
          className="absolute top-full right-0 mt-1 w-48 surface p-2 text-sun"
        >
          {error}
        </p>
      )}
      {!ride.riding && (pending || ride.enterAuto) && (
        <button
          className="tool px-1.5 text-sun"
          disabled={pending}
          aria-label={
            pending ? "Hailing auto" : hail ? "Hail auto" : "Enter auto"
          }
          onClick={boardAuto}
        >
          {pending ? (
            <span role="status">Hailing…</span>
          ) : hail ? (
            "Hail auto"
          ) : (
            "Auto"
          )}
        </button>
      )}
      {ride.riding && (
        <button
          className="tool touch-none px-1.5 select-none active:text-sun"
          aria-label="Hold to brake"
          title="Hold to brake (S)"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            ride.brake(true);
          }}
          onLostPointerCapture={() => ride.brake(false)}
          onKeyDown={(e) => {
            if (e.key === " " || e.key === "Enter") ride.brake(true);
          }}
          onKeyUp={() => ride.brake(false)}
          onBlur={() => ride.brake(false)}
        >
          <OctagonPause size={16} />
          <span className="hidden sm:inline">Brake</span>
        </button>
      )}
    </div>
  );
}
