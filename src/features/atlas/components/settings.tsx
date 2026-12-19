import { RotateCcw } from "lucide-react";
import { defaults } from "../preferences";
import { useAtlas, updatePreferences } from "../store";

const sliders = [
  ["walkSpeed", "Walking speed", 1, 8, 0.1, " m/s"],
  ["sprint", "Sprint multiplier", 1, 4, 0.1, "×"],
  ["flySpeed", "Flight speed", 0.25, 3, 0.05, "×"],
  ["sensitivity", "Look sensitivity", 0.25, 3, 0.05, "×"],
  ["fov", "Walking field of view", 45, 105, 1, "°"],
] as const;

const switches = [
  ["invertY", "Invert vertical look"],
  ["crosshair", "Walking crosshair"],
  ["map", "Desktop minimap"],
  ["showFps", "Frame rate"],
] as const;
export function Settings() {
  const prefs = useAtlas((s) => s.preferences);
  return (
    <div className="grid gap-4">
      {sliders.map(([key, label, min, max, step, unit]) => (
        <label key={key} className="grid gap-1.5">
          <span className="flex justify-between">
            {label}
            <span className="font-mono text-xs text-sun">
              {prefs[key]}
              {unit}
            </span>
          </span>
          <input
            aria-label={label}
            type="range"
            className="h-5 w-full accent-sun"
            min={min}
            max={max}
            step={step}
            value={prefs[key]}
            onChange={(e) =>
              updatePreferences({ [key]: e.target.valueAsNumber })
            }
          />
        </label>
      ))}
      <div className="grid gap-1 border-t border-white/15 pt-2">
        {switches.map(([key, label]) => (
          <label
            key={key}
            className="flex min-h-9 cursor-pointer items-center justify-between"
          >
            {label}
            <input
              className="size-4 accent-sun"
              type="checkbox"
              checked={prefs[key]}
              onChange={(e) => updatePreferences({ [key]: e.target.checked })}
            />
          </label>
        ))}
      </div>
      <button
        className="tool bg-white/5"
        onClick={() => updatePreferences(defaults)}
      >
        <RotateCcw size={15} />
        Restore defaults
      </button>
    </div>
  );
}
