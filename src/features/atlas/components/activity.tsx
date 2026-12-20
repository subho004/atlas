import { patch, updatePreferences, useAtlas } from "../store";
import { RotateCcw } from "lucide-react";

export function Activity() {
  const { density, profile } = useAtlas((s) => s.preferences);
  const stats = useAtlas((s) => s.activity);
  return (
    <fieldset className="grid gap-2 border-t border-white/15 pt-2">
      <legend className="pr-2 font-medium">Street life</legend>
      <label className="grid gap-1">
        <span className="flex justify-between">
          Population density
          <span className="font-mono text-xs text-sun">
            {density ? density + "%" : "Off"}
          </span>
        </span>
        <input
          aria-label="Population density"
          type="range"
          min="0"
          max="180"
          step="10"
          className="h-5 w-full accent-sun"
          value={density}
          onChange={(e) =>
            updatePreferences({ density: e.target.valueAsNumber })
          }
        />
      </label>
      <div className="flex items-end gap-2">
        <label className="grid min-w-0 flex-1 gap-1">
          Day profile
          <select
            className="field"
            aria-label="Day profile"
            value={profile}
            onChange={(e) => {
              const value = e.target.value;
              if (
                value === "Calendar" ||
                value === "Weekday" ||
                value === "Weekend" ||
                value === "Holiday"
              )
                updatePreferences({ profile: value });
            }}
          >
            <option value="Calendar">Use calendar</option>
            <option>Weekday</option>
            <option>Weekend</option>
            <option>Holiday</option>
          </select>
        </label>
        <button
          className="tool gap-1 bg-white/5 px-3"
          disabled={!density}
          onClick={() => patch((s) => ({ replay: s.replay + 1 }))}
        >
          <RotateCcw size={14} />
          Replay
        </button>
      </div>
      {stats && (
        <section
          aria-label="Local activity"
          className="text-xs text-mist tabular-nums"
        >
          <p>
            {stats.phase}
            {stats.loaded && density > 0 ? " · " + stats.district : ""}
          </p>
          {stats.loaded && (
            <p>
              {stats.people} pedestrians · {stats.motors} vehicles ·{" "}
              {stats.near} detailed
            </p>
          )}
          {stats.loaded && density > 0 && stats.activities && (
            <p>{stats.activities}</p>
          )}
          {stats.loaded && stats.queued > 0 && density > 0 && (
            <p>
              {stats.queued} waiting · {stats.atSignal} on signal approaches
            </p>
          )}
          {stats.loaded && density > 0 && (
            <p>
              {stats.crossings} crossing · {stats.pool} pool slots ·{" "}
              {stats.tickMs.toFixed(1)} ms/tick · {stats.drawMs.toFixed(2)}{" "}
              ms/pose
            </p>
          )}
        </section>
      )}
    </fieldset>
  );
}
