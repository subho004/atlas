import {
  ArrowUp,
  Route,
  X,
  CarFront,
  LogOut,
  OctagonPause,
} from "lucide-react";
import { useEffect, useState, useRef } from "react";
import { patch, useAtlas } from "../store";

export function RideControls() {
  const ride = useAtlas((s) => s.ride);
  const heading = useAtlas((s) => (s.ride?.finalWalk ? s.heading : 0));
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
    (!ride.riding &&
      !ride.finalWalk &&
      !ride.available &&
      !ride.enterAuto &&
      !pending &&
      !error)
  )
    return null;
  const stop = ride.destination;
  const label =
    ride.vehicle === "auto" ? "Auto" : ride.vehicle === "car" ? "Car" : "Ride";
  return (
    <>
      <div
        role="group"
        aria-label="Vehicle controls"
        className="pointer-events-auto flex max-w-full gap-1 surface p-1 empty:hidden sm:max-w-80"
      >
        {ride.finalWalk && (
          <div
            className="flex min-w-0 items-center gap-1"
            aria-label="Walk to destination"
            role="group"
          >
            <ArrowUp
              size={16}
              style={{
                transform:
                  "rotate(" + (ride.finalWalk.bearing - heading) + "deg)",
              }}
              className="shrink-0 text-sun"
              aria-hidden
            />
            <span className="min-w-0 truncate" title={ride.finalWalk.name}>
              {ride.finalWalk.name}
            </span>
            <span
              className="shrink-0 text-mist tabular-nums"
              title={ride.finalWalk.name}
            >
              {Math.ceil(ride.finalWalk.metres)} m direct
            </span>
            <button
              aria-label="Dismiss walking direction"
              className="tool"
              onClick={ride.finalWalk.dismiss}
            >
              <X size={14} />
            </button>
          </div>
        )}
        {ride.riding && ride.routeTo && (
          <>
            <button
              aria-label="Choose destination"
              aria-describedby={stop ? "ride-destination" : undefined}
              title={stop?.name ?? "Choose destination (M)"}
              className="tool min-w-0 flex-1 justify-start px-1 text-left text-sun"
              onClick={() => {
                if (document.pointerLockElement) document.exitPointerLock();
                patch({ panel: "Places" });
              }}
            >
              <Route size={16} className="shrink-0 max-sm:hidden" />
              <span className="min-w-0">
                <span className="block truncate" id="ride-destination">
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
            className="tool shrink-0 px-1.5"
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
            className="tool shrink-0 touch-none px-1.5 select-none active:text-sun"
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
      {ride.riding && ride.notice && (
        <p role="status" className="w-56 surface p-2 text-sun">
          {ride.notice}
        </p>
      )}
      {!ride.riding && error && (
        <p role="alert" className="w-48 surface p-2 text-sun">
          {error}
        </p>
      )}
    </>
  );
}
