import { Intelligence } from "./intelligence";
import { MissionsHud } from "./missions-hud";
import { PlaceDetails } from "./place-details";
import { RideControls } from "./ride-controls";
import {
  Camera,
  Waves,
  CircleHelp,
  Flag,
  Maximize,
  ArrowDown,
  ArrowUp,
  LocateFixed,
  Navigation2,
  Info,
  EyeOff,
  ChevronsUp,
} from "lucide-react";
import { patch, useAtlas } from "../store";
import { coordinates } from "../data";
import { DistrictMap } from "./district-map";
import { FlightControls } from "./flight-controls";
import { Touch } from "./touch";

export function Instruments() {
  const {
    worksite,
    ride,
    heading,
    altitude,
    x,
    y,
    nav,
    walk,
    thirdPerson,
    immersion,
    blocked,
    selection,
    preferences,
    fps,
  } = useAtlas();
  const [lat, lon] = coordinates(x, y);
  return (
    <div className="pointer-events-none absolute inset-hud text-xs">
      {worksite && (
        <div
          aria-label="Simulated construction"
          className="absolute bottom-20 left-1/2 -translate-x-1/2 surface rounded-lg px-3 py-1 text-center text-xs whitespace-nowrap max-sm:bottom-44"
        >
          <span className="text-sun">Simulation</span> · {worksite}
        </div>
      )}
      <div className="pointer-events-auto absolute right-0 bottom-28 flex flex-col items-center gap-2 sm:bottom-1/2 sm:translate-y-1/2 [@media(max-height:480px)]:bottom-28 [@media(max-height:480px)]:translate-y-0 [@media(max-height:480px)]:flex-row">
        <button
          aria-label="Face north"
          title="Face north"
          onClick={() => nav?.north()}
          className="relative tool size-10 surface rounded-full"
        >
          <span className="absolute top-0.5 text-[9px] font-bold">N</span>
          <Navigation2
            className="mt-2 fill-sun text-sun"
            style={{ transform: `rotate(${-heading}deg)` }}
            size={16}
          />
        </button>
        <div className="flex flex-col surface p-0.5 [@media(max-height:480px)]:flex-row">
          {walk && (
            <button
              className="tool"
              aria-label={
                ride?.riding ? "Vehicle chase camera" : "Third-person walking"
              }
              aria-pressed={thirdPerson}
              title="Switch camera (B)"
              onClick={(event) => {
                patch({ thirdPerson: !thirdPerson });
                // Keep keyboard focus on the toggle for subsequent Space/Enter.
                if (event.detail > 0)
                  event.currentTarget
                    .closest("main")
                    ?.querySelector("canvas")
                    ?.focus({ preventScroll: true });
              }}
            >
              <Camera size={17} />
            </button>
          )}
          {!walk && (
            <>
              <button
                aria-label="Descend"
                title="Descend"
                onClick={() => nav?.zoom(1)}
                className="tool"
              >
                <ArrowDown size={17} />
              </button>
              <button
                aria-label="Ascend"
                title="Ascend"
                onClick={() => nav?.zoom(-1)}
                className="tool"
              >
                <ArrowUp size={17} />
              </button>
            </>
          )}
          <button
            hidden={ride?.riding}
            aria-label="Return to centre"
            title="Return to centre (R)"
            onClick={() => {
              nav?.go(0, 0);
              patch({ selectedPlace: undefined, selection: "" });
            }}
            className="hidden:hidden tool"
          >
            <LocateFixed size={16} />
          </button>
          <button
            aria-label="Fullscreen"
            title="Fullscreen"
            className="tool hidden sm:flex [@media(max-height:480px)]:hidden"
            onClick={() =>
              document.fullscreenElement
                ? document.exitFullscreen()
                : document.documentElement.requestFullscreen?.()
            }
          >
            <Maximize size={15} />
          </button>
        </div>
      </div>
      <div className="pointer-events-auto absolute bottom-0 left-0 hidden items-end gap-2 md:flex pointer-coarse:hidden">
        {preferences.map && <DistrictMap />}
        <div className="surface px-3 py-1.5 text-[11px]">
          {walk && (
            <div className="flex items-center gap-1 font-semibold">
              <ChevronsUp size={13} className="text-sun" />
              {altitude.toFixed(1)} m
            </div>
          )}
          <span className="font-mono text-mist">
            {lat}° N · {lon}° E
          </span>
        </div>
      </div>
      {walk && immersion > 0 && (
        <div className="absolute top-32 left-1/2 flex -translate-x-1/2 items-center gap-2 surface px-3 py-1.5 sm:top-14">
          <Waves size={14} className="text-sun" />
          {immersion > 0.95 ? "Floating" : "Wading"}
        </div>
      )}
      <PlaceDetails />
      <MissionsHud />
      <div className="absolute top-30 right-0 flex w-full max-w-80 flex-col items-end gap-2 sm:top-15 sm:max-w-[min(20rem,calc(100%-20.5rem))]">
        {walk && <RideControls />}
        <Intelligence />
      </div>
      <Touch />
      {!walk && <FlightControls />}
      {preferences.showFps && (
        <div className="absolute bottom-16 left-1/2 -translate-x-1/2 surface px-2 py-1 font-mono">
          {fps} FPS
        </div>
      )}
      {(blocked || selection) && (
        <button
          onClick={() => patch({ selection: "" })}
          className="pointer-events-auto absolute bottom-14 left-1/2 -translate-x-1/2 surface px-3 py-2 max-md:bottom-32"
        >
          {blocked ? "Path blocked" : selection}
        </button>
      )}
      <div className="pointer-events-auto absolute right-0 bottom-0 flex surface p-0.5 text-mist">
        <button
          className="tool px-1 text-sun lg:px-2"
          aria-label="Missions"
          title="Missions & discovery (N)"
          onClick={() => patch({ panel: "Missions" })}
        >
          <Flag size={16} />
          <span className="hidden lg:inline">Missions</span>
        </button>
        <button
          className="tool"
          aria-label="Hide controls"
          title="Hide controls (H)"
          onClick={() => patch({ hidden: true })}
        >
          <EyeOff size={16} />
        </button>
        <button
          className="tool"
          aria-label="Controls"
          title="Controls (?)"
          onClick={() => patch({ panel: "Controls" })}
        >
          <CircleHelp size={16} />
        </button>
        <button
          className="tool"
          aria-label="Sources"
          title="Data sources & credits"
          onClick={() => patch({ panel: "Sources" })}
        >
          <Info size={16} />
        </button>
      </div>
    </div>
  );
}
