import { ChevronLeft, ChevronRight, Usb, ArrowUpRight } from "lucide-react";
import { active, type Receiver, type RadioState } from "../../radio/receiver";
import { broadcaster, mhz } from "../../radio/fm-guide";
import { FmLocation } from "./fm-location";
import { FmPreset } from "./fm-preset";
type TunerProps = { radio: Receiver; state: RadioState };

export function FmTuner({ radio, state }: TunerProps) {
  const { market, khz } = state.dial;
  const name = market.stations[khz];
  const site = broadcaster(name);
  const connected = state.current?.provider === "fm" && active(state.status);
  const supported = typeof navigator !== "undefined" && !!navigator.usb;
  return (
    <div className="grid gap-3">
      <FmLocation radio={radio} state={state} />
      <div className="rounded-xl bg-black/25 p-2.5">
        <div className="flex items-center justify-between">
          <button
            className="tool"
            aria-label="Previous FM frequency"
            onClick={() => radio.dial.step(-1)}
          >
            <ChevronLeft size={19} />
          </button>
          <div className="text-center">
            <p className="font-mono text-2xl font-semibold text-sun">
              {mhz(khz)}
              <span className="text-xs font-normal text-mist"> MHz</span>
            </p>
            <p className="text-[11px]">{name ?? "Manual tuning"}</p>
          </div>
          <button
            className="tool"
            aria-label="Next FM frequency"
            onClick={() => radio.dial.step(1)}
          >
            <ChevronRight size={19} />
          </button>
        </div>
        <div
          className="mx-2 flex items-end justify-between text-white/50"
          aria-hidden
        >
          {Array.from({ length: 42 }, (_, i) => 87500 + 500 * i).map((f) => (
            <span
              key={f}
              className={
                f % 2000 === 0 ? "h-2 w-px bg-white/60" : "h-1 w-px bg-white/40"
              }
            />
          ))}
        </div>
        <input
          className="block w-full accent-sun"
          type="range"
          aria-label="FM frequency"
          aria-valuetext={mhz(khz) + " MHz"}
          min={87500}
          max={108000}
          step={100}
          value={khz}
          onChange={(e) => radio.dial.select(e.currentTarget.valueAsNumber)}
        />
        <div className="flex justify-between font-mono text-[10px] text-mist">
          <span>87.5</span>
          <span>108.0</span>
        </div>
        <div className="mt-1 flex items-center gap-2">
          <button
            className="tool bg-sun px-2 text-ink hover:bg-sun/90 hover:text-ink disabled:cursor-default disabled:bg-white/15 disabled:text-mist"
            disabled={!supported && !connected}
            onClick={connected ? radio.stop : radio.dial.connect}
          >
            <Usb size={15} />
            {connected ? "Disconnect USB" : "Connect USB"}
          </button>
          {site && (
            <a
              className="ml-auto inline-flex items-center gap-1 text-sun"
              href={site}
              rel="noopener noreferrer"
              target="_blank"
              onClick={() => {
                if (active(state.status)) radio.toggle();
                if (state.cityOn) radio.ambience();
              }}
            >
              {name === "Indigo" ? "Listen on Indigo" : "Broadcaster"}
              <ArrowUpRight size={14} />
            </a>
          )}
        </div>
      </div>
      <p className="text-[11px] text-mist">
        {supported
          ? "For local reception, connect an RTL-SDR and antenna."
          : "USB FM needs a WebUSB browser, RTL-SDR and antenna."}{" "}
        The guide lists frequencies. Reception depends on your physical
        location.
      </p>
      <FmPreset radio={radio} state={state} />
      <ul className="divide-y divide-white/10">
        {Object.entries(market.stations).map(([f, label]) => (
          <li key={f}>
            <button
              className="tool w-full justify-start gap-3 px-1.5 aria-pressed:bg-white/10 aria-pressed:text-sun"
              aria-label={mhz(Number(f)) + " " + label}
              aria-pressed={Number(f) === khz}
              onClick={() => radio.dial.select(Number(f))}
            >
              <span className="w-10 text-right font-mono">
                {mhz(Number(f))}
              </span>
              {label}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
