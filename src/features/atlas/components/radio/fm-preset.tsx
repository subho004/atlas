import { useState } from "react";
import type { Receiver, RadioState } from "../../radio/receiver";
import { mhz } from "../../radio/fm-guide";

type PresetProps = { radio: Receiver; state: RadioState };
export function FmPreset({ radio, state }: PresetProps) {
  const [error, setError] = useState<string>();
  const { khz, mapped, market } = state.dial;
  const a = state.current;
  return (
    <div className="grid gap-2">
      {mapped.includes(khz) && (
        <div className="flex gap-1">
          <button
            className="tool bg-white/10 px-2"
            onClick={() => radio.dial.playMapped()}
          >
            Play my stream
          </button>
          <button
            className="tool px-2"
            onClick={() => {
              if (
                a?.provider === "custom" &&
                a.khz === khz &&
                a.market === market.city
              )
                radio.stop();
              radio.dial.forget();
            }}
          >
            Remove
          </button>
        </div>
      )}
      <details>
        <summary className="cursor-pointer py-1 text-sun">
          Map my stream to {mhz(khz)} MHz
        </summary>
        <p className="mb-2 text-mist">
          Use only streams you have permission to play. This unverified URL goes
          directly to the host and stays in this tab until reload.
        </p>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const problem = radio.dial.assign(
              String(new FormData(form).get("stream") ?? ""),
            );
            setError(problem);
            if (!problem) form.reset();
          }}
        >
          <input
            name="stream"
            aria-label="FM stream URL"
            autoComplete="off"
            inputMode="url"
            spellCheck={false}
            maxLength={2048}
            required
            placeholder="Direct HTTPS audio"
            className="field flex-1"
          />
          <button className="tool bg-white/10 px-2">Map &amp; play</button>
        </form>
        {error && (
          <p role="alert" className="text-sun">
            {error}
          </p>
        )}
      </details>
      {mapped.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {mapped.map((f) => (
            <button
              className="tool bg-white/10 px-2"
              key={f}
              aria-label={"Play mapped " + mhz(f)}
              onClick={() => radio.dial.playMapped(f)}
            >
              {mhz(f)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
