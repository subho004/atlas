import { Playlist } from "./playlist";
import { MissionsInline } from "../missions-inline";
import { sourceLabel, broadcastControls } from "./fm-sources";
import { FmTuner } from "./fm-tuner";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Radio as Tuner, Power, Minus } from "lucide-react";
import { active as isPlaying, createReceiver } from "../../radio/receiver";
import { personal } from "../../radio/catalogue";
import { patch, useAtlas } from "../../store";
import { PersonalSources } from "./personal-sources";
import { StationDirectory } from "./station-directory";
import { RadioMixer } from "./radio-mixer";
import { Transport } from "./transport";
import { NowPlaying } from "./now-playing";

function setOpen(radioOpen: boolean) {
  patch({ radioOpen });
}

export function Radio() {
  const [radio] = useState(createReceiver);
  const open = useAtlas((s) => s.radioOpen);
  const [onlyLive, setOnlyLive] = useState(false);
  const tab = useAtlas((s) => s.radioTab);
  const state = useSyncExternalStore(
    radio.subscribe,
    radio.snapshot,
    radio.server,
  );

  const filtered =
    onlyLive && ((open && tab === "FM") || (!open && state.onDial));
  const walk = useAtlas((s) => s.walk);
  const blocked = useAtlas((s) => !!(s.panel || s.status || s.hidden));
  useEffect(() => radio.connect(), [radio]);
  useEffect(() => {
    if (blocked) return;
    function key(e: KeyboardEvent) {
      if (e.ctrlKey || e.altKey || e.metaKey || e.repeat) return;
      if (e.key === "Escape" && open) {
        setOpen(false);
        return;
      }
      if (
        e.target instanceof Element &&
        e.target.closest("input,select,textarea,dialog,[contenteditable]")
      )
        return;
      const k = e.key.toLowerCase();
      if (k === "i") {
        if (!open && document.pointerLockElement) document.exitPointerLock();
        setOpen(!open);
      } else if (k === "k") {
        if (filtered) broadcastControls(radio).toggle();
        else if (
          tab === "FM" &&
          open &&
          !state.onDial &&
          !isPlaying(state.status)
        )
          radio.dial.tune();
        else radio.toggle();
      } else if (k === "[" || k === "]") {
        const direction = k === "[" ? -1 : 1;
        if (filtered) broadcastControls(radio).step(direction);
        else if (tab === "FM" && open) radio.dial.step(direction);
        else radio.step(direction);
      } else return;
      e.preventDefault();
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [radio, blocked, open, tab, filtered, state.onDial, state.status]);
  if (blocked) return null;
  const active = state.status !== "off";
  const item = state.current;
  const name =
    state.status === "error"
      ? "Unavailable"
      : item && (personal(item) ? item.title : item.station);
  return (
    <div className="pointer-events-none absolute inset-hud text-xs">
      {open ? (
        <section
          data-radio-open
          aria-label="Atlas Radio"
          data-walk={walk}
          className="pointer-events-auto absolute top-32 left-0 max-h-[calc(100%-8rem)] w-80 max-w-full overflow-y-auto overscroll-contain surface bg-ink/95 px-4 pb-3 max-sm:data-[walk=true]:top-46 max-sm:data-[walk=true]:max-h-[calc(100%-11.5rem)] sm:top-14 sm:max-h-[calc(100%-3.5rem)]"
        >
          <div className="sticky top-0 z-10 flex items-center gap-1 bg-ink py-2">
            <Tuner size={16} className="text-sun" />
            <h2 className="mr-auto ml-1 text-sm font-semibold">Atlas Radio</h2>
            <button
              className="tool text-mist"
              title="Turn off radio"
              aria-label="Turn off radio"
              onClick={radio.stop}
            >
              <Power size={15} />
            </button>
            <button
              className="tool text-mist"
              title="Minimize radio (I)"
              aria-label="Minimize radio"
              onClick={() => setOpen(false)}
            >
              <Minus size={18} />
            </button>
          </div>
          <MissionsInline />
          <div className="grid gap-2">
            <div className="flex gap-3 border-t border-white/10 pt-1">
              {(["Stations", "FM", "Personal"] as const).map((t) => (
                <button
                  key={t}
                  className="min-h-9 border-b-2 border-transparent font-medium text-mist aria-pressed:border-sun aria-pressed:text-sun"
                  aria-pressed={tab === t}
                  onClick={() => patch({ radioTab: t })}
                >
                  {t}
                </button>
              ))}
              <a
                className="ml-auto self-center text-mist hover:underline"
                href="/radio/provenance.txt"
                target="_blank"
                rel="noopener noreferrer"
              >
                Credits ↗
              </a>
            </div>
            {tab !== "FM" && (
              <>
                <NowPlaying radio={radio} state={state} />
                <Transport radio={radio} state={state} />
              </>
            )}
            <RadioMixer radio={radio} state={state} />
            {tab === "FM" ? (
              <FmTuner
                radio={radio}
                state={state}
                onlyLive={onlyLive}
                filter={() => setOnlyLive(!onlyLive)}
              />
            ) : tab === "Personal" ? (
              <PersonalSources radio={radio} />
            ) : (
              <>
                <Playlist radio={radio} state={state} />
                <StationDirectory radio={radio} state={state} />
              </>
            )}
          </div>
        </section>
      ) : (
        <div
          data-walk={walk}
          data-active={active}
          className="pointer-events-auto absolute top-15 left-0 flex max-w-full items-center surface p-1 max-sm:data-[active=true]:top-32 max-sm:data-[active=true]:data-[walk=true]:top-46 sm:top-14"
        >
          <button
            aria-label="Radio"
            aria-describedby={active ? "radio-source" : undefined}
            title="Atlas Radio (I)"
            onClick={() => setOpen(true)}
            className="tool px-1.5"
          >
            <Tuner
              size={16}
              className={state.cityOn || active ? "text-sun" : "text-mist"}
            />
            {active ? (
              <span className="grid max-w-24 justify-items-start leading-tight">
                <span className="max-w-full truncate">{name}</span>
                <span className="text-[10px] text-sun" id="radio-source">
                  {sourceLabel(state)}
                </span>
              </span>
            ) : (
              <span className="hidden sm:inline">Radio</span>
            )}
          </button>
          {active && (
            <Transport mini filtered={filtered} radio={radio} state={state} />
          )}
        </div>
      )}
    </div>
  );
}
