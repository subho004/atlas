"use client";

import { asset } from "@/lib/assets";
import Script from "next/script";
import { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  Footprints,
  Navigation,
  ChevronDown,
  Settings2,
  Eye,
  Sun,
  Moon,
  LoaderCircle,
} from "lucide-react";
import { ist } from "../climate";
import { sunVisible } from "../engine/solar";
import { patch, useAtlasFields, useAtlas, switchMode } from "../store";
import { start } from "../engine/scene";
import { Overview, Instruments } from "./instruments";
import { RepositoryLink } from "./repository-link";
import { Radio } from "./radio/radio";
import { usePosition } from "./position";
import { Panel } from "./panel";
import { useShortcuts } from "./shortcuts";

declare global {
  interface Window {
    Cesium: typeof import("cesium");
  }
}

export function Explorer() {
  const root = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  useShortcuts();
  const {
    x,
    y,
    selectedPlace,
    walk,
    thirdPerson,
    switching,
    status,
    failed,
    clock,
    panel,
    nav,
    hidden,
    preferences,
  } = useAtlasFields(
    "x",
    "y",
    "selectedPlace",
    "walk",
    "thirdPerson",
    "switching",
    "status",
    "failed",
    "clock",
    "panel",
    "nav",
    "hidden",
    "preferences",
  );
  const now = useAtlas((s) => Math.floor(s.now / 60_000) * 60_000);
  const day = useAtlas((s) => sunVisible(s.sun));
  const here = usePosition(x, y);
  const mapTitle = selectedPlace?.id.startsWith("area:")
    ? selectedPlace.name
    : "Bengaluru";
  useEffect(() => {
    if (!ready || !root.current) return;
    try {
      return start(root.current, window.Cesium);
    } catch {
      patch({
        failed: true,
        status: "Atlas needs WebGL 2. Enable hardware acceleration and reload.",
      });
    }
  }, [ready]);
  const DayIcon = day ? Sun : Moon;
  return (
    <main className="group/world relative h-dvh w-full overflow-hidden">
      <Script
        src={asset("/cesium/Cesium.js")}
        onReady={() => setReady(true)}
        onError={() =>
          patch({ failed: true, status: "Unable to load Cesium." })
        }
      />
      <div
        ref={root}
        aria-label="Bengaluru 3D view"
        className="absolute inset-0"
      />

      {walk && !thirdPerson && preferences.crosshair && !hidden && (
        <div
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-1/2 size-1.5 -translate-1/2 rounded-full border border-black/60 bg-white/85"
        />
      )}
      {(hidden || status) && !panel && (
        <div className="absolute top-3 left-3 z-10 surface p-1">
          <RepositoryLink />
        </div>
      )}
      {hidden ? (
        <button
          className="absolute top-3 right-3 tool surface opacity-45 hover:opacity-100"
          title="Show controls (H)"
          aria-label="Show controls"
          onClick={() => patch({ hidden: false })}
        >
          <Eye size={16} />
        </button>
      ) : (
        <>
          <header className="pointer-events-none absolute inset-hud flex items-start justify-between gap-1 text-xs">
            <div className="pointer-events-auto flex items-center surface p-1">
              <h1 className="flex items-center gap-1.5 px-1 text-base font-semibold tracking-tight max-[339px]:sr-only md:px-2">
                <svg
                  width="20"
                  height="20"
                  viewBox="4 5 32 28"
                  aria-hidden
                  fill="currentColor"
                  className="text-sun"
                >
                  <path d="M4 33 20 5l16 28h-7L20 17l-4 7h5l3 5H13l-2 4Z" />
                </svg>
                <span className="sr-only md:not-sr-only">Atlas</span>
                <span className="sr-only"> – Explore Bengaluru in 3D</span>
              </h1>
              {!status && !panel && <RepositoryLink />}
              <div className="h-4 border-r border-white/15" />
              <button
                className="tool px-1 sm:px-2"
                title="Map & places (M)"
                aria-describedby="map-position"
                onClick={() => patch({ panel: "Places" })}
              >
                <span className="grid max-w-24 min-w-0 text-left max-[360px]:max-w-16 sm:max-md:max-w-16 lg:max-w-52">
                  <span className="truncate">{mapTitle}</span>
                  <span
                    data-location
                    aria-hidden
                    className="truncate text-[10px] leading-tight text-sun md:hidden pointer-coarse:block"
                  >
                    {here.marker.area === mapTitle ? here.bearing : here.label}
                  </span>
                </span>
                <span hidden id="map-position">
                  {here.offset} {here.marker.landmark}
                </span>
                <ChevronDown size={14} className="text-mist" />
              </button>
            </div>
            <div className="pointer-events-auto absolute top-15 left-1/2 flex -translate-x-1/2 gap-1 surface p-1 sm:top-0">
              {([false, true] as const).map((onFoot) => {
                const Icon = onFoot ? Footprints : Navigation;
                return (
                  <button
                    key={String(onFoot)}
                    className="tool px-2 md:px-3"
                    disabled={!nav || switching}
                    aria-pressed={walk === onFoot}
                    title="Switch mode (V)"
                    onClick={() => {
                      root.current?.querySelector("canvas")?.focus();
                      void switchMode(onFoot);
                    }}
                  >
                    {switching && walk !== onFoot ? (
                      <LoaderCircle className="animate-spin" size={15} />
                    ) : (
                      <Icon size={15} className="max-[370px]:hidden" />
                    )}
                    {onFoot ? "Walk" : "Fly"}
                  </button>
                );
              })}
              <button
                className="tool gap-1 px-2 text-sun"
                aria-haspopup="dialog"
                aria-expanded={panel === "Features"}
                onClick={() => patch({ panel: "Features" })}
              >
                <BookOpen
                  size={15}
                  className="max-[370px]:hidden"
                  aria-hidden
                />
                Features
              </button>
            </div>
            <div className="pointer-events-auto flex items-center surface p-1">
              <button
                className="tool px-2"
                aria-label="Environment"
                title="Environment (T)"
                onClick={() => patch({ panel: "Environment" })}
              >
                <DayIcon className="text-sun" size={16} />
                <span className="tabular-nums max-[360px]:hidden">
                  {clock || now ? ist(now).slice(11) : "–"}
                </span>
                <span className="hidden text-mist sm:block">
                  {clock && clock.rate > 1 ? clock.rate + "×" : "IST"}
                </span>
              </button>
              <div className="mx-0.5 h-4 border-r border-white/15" />
              <button
                className="tool"
                aria-label="Settings"
                title="Settings (P)"
                onClick={() => patch({ panel: "Settings" })}
              >
                <Settings2 size={17} />
              </button>
            </div>
          </header>
          <Instruments />
        </>
      )}
      <Radio />
      {status && (
        <div className="absolute inset-0 grid place-content-center bg-ink/70 p-4 text-center">
          <div className="flex max-h-[85dvh] max-w-sm flex-col items-center gap-4 overflow-auto surface p-6">
            {!failed && (
              <LoaderCircle size={30} className="animate-spin text-sun" />
            )}
            <span role="status" data-nosnippet="">
              {status}
            </span>
            <Overview />
            {failed && (
              <button className="tool px-6" onClick={() => location.reload()}>
                Retry
              </button>
            )}
          </div>
        </div>
      )}
      {panel && <Panel key={panel} title={panel} />}
    </main>
  );
}
