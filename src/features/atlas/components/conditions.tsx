import { SiteReplay } from "./site-replay";
import { MetroTimes } from "./metro-times";
import { Activity } from "./activity";
import { TimeControls } from "./time-controls";
import { seasons, type Season, type Weather } from "../climate";
import { patch, useConditions, type Conditions } from "../store";

export function ConditionsPanel() {
  const s = useConditions();
  const stats = s.telemetry;
  return (
    <div className="grid gap-4">
      <TimeControls />
      <SiteReplay />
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
      <MetroTimes />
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
