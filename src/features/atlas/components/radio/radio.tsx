import { MissionsInline } from "../missions-inline";
import { FmTuner } from "./fm-tuner";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Radio as Tuner, Power, Minus } from "lucide-react";
import { createReceiver } from "../../radio/receiver";
import { personal } from "../../radio/catalogue";
import { useAtlas } from "../../store";
import { PersonalSources } from "./personal-sources";
import { StationDirectory } from "./station-directory";
import { RadioMixer } from "./radio-mixer";
import { Transport } from "./transport";
import { NowPlaying } from "./now-playing";

export function Radio() {
  const [radio] = useState(createReceiver);
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState("Stations");
  const state = useSyncExternalStore(
    radio.subscribe,
    radio.snapshot,
    radio.server,
  );
  const provider = state.current?.provider;
  const riding = useAtlas((s) => s.ride?.riding);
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
      } else if (k === "k") radio.toggle();
      else if (k === "[" || k === "]") {
        const direction = k === "[" ? -1 : 1;
        if (tab === "FM" && open && provider !== "custom")
          radio.dial.step(direction);
        else radio.step(direction);
      } else return;
      e.preventDefault();
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [radio, blocked, open, tab, provider]);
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
          data-riding={riding}
          className="pointer-events-auto absolute top-32 left-0 max-h-[calc(100%-8rem)] w-80 max-w-full overflow-y-auto overscroll-contain surface bg-ink/95 px-4 pb-3 max-sm:data-[riding=true]:top-44 max-sm:data-[riding=true]:max-h-[calc(100%-11rem)] sm:top-14 sm:max-h-[calc(100%-3.5rem)]"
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
              {["Stations", "FM", "Personal"].map((t) => (
                <button
                  key={t}
                  className="min-h-9 border-b-2 border-transparent font-medium text-mist aria-pressed:border-sun aria-pressed:text-sun"
                  aria-pressed={tab === t}
                  onClick={() => setTab(t)}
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
            {tab === "FM" && active && (
              <>
                <div className="flex items-center justify-between gap-2">
                  <span className="min-w-0 truncate">
                    <span
                      className="text-sun capitalize"
                      data-playback={state.status}
                      aria-live="polite"
                    >
                      {state.status}
                    </span>{" "}
                    · {name}
                  </span>
                  <Transport mini radio={radio} state={state} />
                </div>
                {state.message && (
                  <p role="alert" className="text-sun">
                    {state.message}
                  </p>
                )}
              </>
            )}
            <RadioMixer radio={radio} state={state} />
            {tab === "FM" ? (
              <FmTuner radio={radio} state={state} />
            ) : tab === "Personal" ? (
              <PersonalSources radio={radio} />
            ) : (
              <StationDirectory radio={radio} state={state} />
            )}
          </div>
        </section>
      ) : (
        <div
          data-riding={riding}
          data-active={active}
          className="pointer-events-auto absolute top-15 left-0 flex max-w-full items-center surface p-1 max-sm:data-[active=true]:top-32 max-sm:data-[active=true]:data-[riding=true]:top-44 sm:top-14"
        >
          <button
            aria-label="Radio"
            title="Atlas Radio (I)"
            onClick={() => setOpen(true)}
            className="tool px-1.5"
          >
            <Tuner
              size={16}
              className={state.cityOn || active ? "text-sun" : "text-mist"}
            />
            {active ? (
              <span className="max-w-24 truncate">{name}</span>
            ) : (
              <span className="hidden sm:inline">Radio</span>
            )}
          </button>
          {active && <Transport mini radio={radio} state={state} />}
        </div>
      )}
    </div>
  );
}
