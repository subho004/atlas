import { AudioLines, Volume2, VolumeX } from "lucide-react";
import { city } from "../../radio/catalogue";
import type { Receiver, RadioState } from "../../radio/receiver";

type MixerProps = { radio: Receiver; state: RadioState };
export function RadioMixer({ radio, state }: MixerProps) {
  const Icon = state.muted ? VolumeX : Volume2;
  return (
    <div className="grid grid-cols-[auto_1fr_2rem] items-center gap-x-3 text-mist">
      <button
        className="tool justify-start px-1.5 aria-pressed:bg-white/10 aria-pressed:text-sun"
        aria-pressed={state.muted}
        aria-label="Mute radio"
        onClick={() => radio.save({ muted: !state.muted })}
      >
        <Icon size={15} />
        {state.muted ? "Muted" : "Radio"}
      </button>
      <input
        type="range"
        aria-label="Radio volume"
        value={Math.round(state.volume * 100)}
        min={0}
        max={100}
        onChange={(e) =>
          radio.save({
            volume: e.currentTarget.valueAsNumber / 100,
            muted: false,
          })
        }
        className="w-full min-w-0 accent-sun"
      />
      <span className="text-right tabular-nums">
        {Math.round(state.volume * 100)}%
      </span>
      {city && (
        <>
          <button
            aria-label="City ambience"
            aria-pressed={state.cityOn}
            className="tool justify-start px-1.5 aria-pressed:text-sun"
            onClick={radio.ambience}
          >
            <AudioLines size={15} />
            City {state.cityOn ? "on" : "off"}
          </button>
          <input
            type="range"
            aria-label="City volume"
            value={Math.round(state.ambient * 100)}
            min={0}
            max={100}
            onChange={(e) =>
              radio.save({ ambient: e.currentTarget.valueAsNumber / 100 })
            }
            className="w-full min-w-0 accent-sun"
          />
          <span className="text-right tabular-nums">
            {Math.round(state.ambient * 100)}%
          </span>
        </>
      )}
      {state.cityError && (
        <p className="col-span-3 text-sun" role="alert">
          City audio interrupted. Tap City to retry.
        </p>
      )}
    </div>
  );
}
