import { useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Usb,
  ArrowUpRight,
  Play,
  Pause,
} from "lucide-react";
import { active, type Receiver, type RadioState } from "../../radio/receiver";
import { broadcaster, mhz } from "../../radio/fm-guide";
import { fmSources, broadcastControls } from "./fm-sources";
import { credit, personal } from "../../radio/catalogue";
import { FmLocation } from "./fm-location";
import { FmPreset } from "./fm-preset";
type TunerProps = {
  radio: Receiver;
  state: RadioState;
  onlyLive: boolean;
  filter: () => void;
};

export function FmTuner({ radio, state, onlyLive, filter }: TunerProps) {
  const { market, khz } = state.dial;
  const [preview, setPreview] = useState<number>();
  const frequency = preview ?? khz;
  const name = market.stations[frequency];
  const site = broadcaster(name);
  const item = state.current;
  const playing = active(state.status);
  const { connected, all, broadcasts, source } = fmSources(state);
  const supported = typeof navigator !== "undefined" && !!navigator.usb;
  const tuned = state.onDial && playing;
  const Icon = tuned ? Pause : Play;
  const frequencies = onlyLive ? broadcasts : all;
  const controls = onlyLive ? broadcastControls(radio) : undefined;
  const step = controls?.step ?? radio.dial.step;
  const unavailable = !tuned && onlyLive && !broadcasts.includes(khz);
  return (
    <div className="grid gap-2">
      <FmLocation radio={radio} state={state} />
      <button
        className="tool justify-between bg-white/5 px-2 text-mist"
        aria-label="Playable broadcasts only"
        aria-pressed={onlyLive}
        onClick={filter}
      >
        Playable broadcasts only{" "}
        <span>
          {onlyLive ? "On" : "Off"} · {broadcasts.length}
        </span>
      </button>
      {onlyLive && !broadcasts.length && (
        <p role="status" className="text-sun">
          No playable broadcasts in this guide. Turn off the filter for Atlas
          music, personal streams or USB.
        </p>
      )}
      <div className="grid gap-2 rounded-xl bg-black/25 p-3">
        <div className="flex items-center justify-between">
          <button
            className="tool"
            aria-label="Previous FM frequency"
            disabled={controls?.empty}
            onClick={() => step(-1)}
          >
            <ChevronLeft size={19} />
          </button>
          <div className="text-center">
            <p className="font-mono text-2xl font-semibold text-sun">
              {mhz(frequency)}{" "}
              <span className="text-xs font-normal text-mist">MHz</span>
            </p>
            <p className="text-[11px] text-mist">{name ?? "Manual tuning"}</p>
          </div>
          <button
            className="tool"
            aria-label="Next FM frequency"
            disabled={controls?.empty}
            onClick={() => step(1)}
          >
            <ChevronRight size={19} />
          </button>
        </div>
        <input
          className="block w-full accent-sun"
          type="range"
          aria-label="FM frequency"
          disabled={onlyLive}
          aria-valuetext={mhz(frequency) + " MHz"}
          min={87500}
          max={108000}
          step={100}
          value={frequency}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            setPreview(khz);
          }}
          onPointerCancel={() => setPreview(undefined)}
          onPointerUp={(e) => {
            setPreview(undefined);
            radio.dial.tune(e.currentTarget.valueAsNumber);
          }}
          onChange={(e) => {
            if (preview !== undefined)
              setPreview(e.currentTarget.valueAsNumber);
            else radio.dial.tune(e.currentTarget.valueAsNumber);
          }}
        />
        <button
          className="tool w-full bg-sun px-2 text-ink hover:bg-snow hover:text-ink disabled:bg-white/10 disabled:text-mist"
          disabled={unavailable}
          aria-label={tuned ? "Pause radio" : "Play frequency"}
          onClick={() => {
            if (tuned) radio.toggle();
            else if (controls) controls.toggle();
            else radio.dial.tune();
          }}
        >
          <Icon size={15} fill="currentColor" />
          {unavailable
            ? "Broadcast unavailable"
            : (tuned ? "Pause" : "Play") + " · " + source(khz)}
        </button>
        {item && state.status !== "off" && (
          <div className="text-center text-[11px]" aria-live="polite">
            <span className="text-sun capitalize" data-playback={state.status}>
              {state.status}
            </span>{" "}
            · {personal(item) ? item.title : item.station}
            {!state.onDial && playing && (
              <button
                className="ml-1 tool text-sun"
                aria-label="Pause radio"
                onClick={radio.toggle}
              >
                <Pause size={13} />
              </button>
            )}
            {!personal(item) && item.attributionRequired && (
              <p>
                <a
                  className="underline"
                  href={item.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {credit(item)}
                </a>{" "}
                ·{" "}
                <a
                  className="underline"
                  href={item.licenceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {item.licence}
                </a>{" "}
                {item.changes}
              </p>
            )}
          </div>
        )}
        {state.message && (
          <p role="alert" className="text-sun">
            {state.message}
          </p>
        )}
        {!onlyLive && !connected && source(frequency) === "Atlas music" && (
          <p className="text-[11px] leading-relaxed text-mist">
            {broadcasts.length > 0
              ? "No live feed here."
              : "No approved live feeds in this guide."}{" "}
            You’ll hear original Atlas music.
          </p>
        )}
        {site && (
          <a
            className="inline-flex items-center justify-center gap-1 text-sun"
            href={site}
            rel="noopener noreferrer"
            target="_blank"
            onClick={() => {
              if (playing) radio.toggle();
              if (state.cityOn) radio.ambience();
            }}
          >
            {name === "Indigo"
              ? "Listen on Indigo"
              : site === "https://akashvani.gov.in/radio/live.php"
                ? "Listen on Akashvani"
                : "Open " + name + " website"}
            <ArrowUpRight size={13} />
          </a>
        )}
      </div>
      {frequencies.length > 0 && (
        <ul aria-label="Frequency presets" className="divide-y divide-white/10">
          {frequencies.map((f) => (
            <li key={f}>
              <button
                className="tool w-full justify-start gap-2 px-1.5 aria-pressed:bg-white/10 aria-pressed:text-sun"
                aria-label={mhz(f) + " " + (market.stations[f] ?? "My stream")}
                aria-pressed={f === khz}
                onClick={() => radio.dial.tune(f)}
              >
                <span className="w-10 shrink-0 text-right font-mono">
                  {mhz(f)}
                </span>
                <span className="truncate">
                  {market.stations[f] ?? "My stream"}
                </span>
                <span className="ml-auto shrink-0 text-[10px] text-mist">
                  {source(f)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {!onlyLive && <FmPreset radio={radio} state={state} />}
      {(!onlyLive || connected) && (
        <details className="border-t border-white/10 pt-2">
          <summary className="cursor-pointer py-1 text-mist">
            Optional USB receiver
          </summary>
          <p className="my-2 text-mist">
            {supported
              ? "Receive local broadcasts using an RTL-SDR and antenna."
              : "Hardware tuning requires WebUSB, an RTL-SDR and an antenna."}
          </p>
          <button
            className="tool bg-white/10 px-2 disabled:text-mist"
            disabled={!supported && !connected}
            onClick={connected ? radio.stop : radio.dial.connect}
          >
            <Usb size={15} />
            {connected ? "Disconnect USB" : "Connect USB"}
          </button>
        </details>
      )}
    </div>
  );
}
