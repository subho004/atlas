import { solarBearing } from "../engine/solar";
import { Activity } from "./activity";
import {
  changeTime,
  climate,
  ist,
  seasons,
  type Season,
  type Weather,
} from "../climate";
import { patch, useConditions, type Conditions } from "../store";
export function ConditionsPanel() {
  const s = useConditions();
  const stats = s.telemetry;
  const stamp = ist(s.time ?? s.now);
  const [date, time] = stamp.split("T");
  function set(value: string, reset = false) {
    const ms = changeTime(value);
    if (ms !== undefined) patch({ time: ms, ...(reset ? climate(ms) : {}) });
  }
  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between">
        <div>
          Bengaluru · IST
          <p className="text-xs text-mist tabular-nums">
            Sun altitude {s.sun}° · {solarBearing(s.azimuth)}
          </p>
        </div>
        <button
          className="tool px-4"
          aria-pressed={s.time === null}
          onClick={() => patch({ time: null, ...climate(Date.now()) })}
        >
          Live time
        </button>
      </div>
      <div className="grid grid-cols-1 gap-2 min-[380px]:grid-cols-[1.3fr_1fr]">
        <input
          aria-label="Date"
          className="field w-full"
          type="date"
          min="1900-01-01"
          max="2100-12-31"
          value={date}
          onChange={(e) => set(e.target.value + "T" + time, true)}
        />
        <input
          aria-label="Time"
          className="field"
          type="time"
          value={time}
          onChange={(e) => set(date + "T" + e.target.value)}
        />
      </div>
      <input
        aria-label="Time of day"
        className="w-full accent-sun"
        type="range"
        max="1439"
        value={Number(time.slice(0, 2)) * 60 + Number(time.slice(3))}
        onChange={(e) =>
          set(
            date +
              "T" +
              new Date(Number(e.target.value) * 60000)
                .toISOString()
                .slice(11, 16),
          )
        }
      />
      <div className="grid grid-cols-2 gap-2">
        <label className="grid min-w-0 gap-1">
          Season
          <select
            className="field"
            aria-label="Season"
            value={s.season}
            onChange={(e) => {
              const season = e.target.value as Season;
              patch({ season, ...seasons[season] });
            }}
          >
            {Object.keys(seasons).map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        <label className="grid min-w-0 gap-1">
          Weather
          <select
            className="field"
            value={s.weather}
            onChange={(e) => patch({ weather: e.target.value as Weather })}
          >
            {["Clear", "Cloudy", "Haze", "Rain"].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
      </div>
      <label className="grid gap-3">
        Wind · {s.wind} m/s
        <input
          className="accent-sun"
          type="range"
          min="0"
          max="18"
          value={s.wind}
          onChange={(e) => patch({ wind: e.target.valueAsNumber })}
        />
      </label>
      <div className="flex gap-5">
        {(["shadows", "water"] as const).map((k) => (
          <label
            key={k}
            className="flex min-h-11 items-center gap-2 capitalize"
          >
            <input
              className="size-5 accent-sun"
              type="checkbox"
              checked={s[k]}
              onChange={(e) => patch({ [k]: e.target.checked })}
            />
            {k}
          </label>
        ))}
      </div>
      <label className="flex items-center justify-between border-t border-white/15 pt-3">
        Quality
        <select
          className="field"
          value={s.quality}
          onChange={(e) =>
            patch({ quality: e.target.value as Conditions["quality"] })
          }
        >
          <option>Auto</option>
          <option>Eco</option>
          <option>High</option>
        </select>
      </label>
      <Activity />
      <section
        aria-label="Rendering performance"
        className="grid gap-1 text-xs text-mist tabular-nums"
      >
        <p className="font-medium text-snow">
          {s.fps} FPS · {Number(s.scale.toFixed(2))}× resolution
          {stats && <> · {stats.p95.toFixed(1)} ms p95</>}
        </p>
        {stats && (
          <p>
            {stats.tiles} visible tiles ·{" "}
            {stats.triangles.toLocaleString("en-US")} triangles
          </p>
        )}
        <p>
          {s.memory} MiB tile cache
          {stats &&
            ` · ${(stats.textureBytes / 1048576).toFixed(1)} MiB visible tile textures`}
        </p>
      </section>
    </div>
  );
}
