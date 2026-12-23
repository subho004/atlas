import { useState } from "react";
import type { Pose } from "../engine/navigation/pose";
import { Camera, ArrowDownToLine, ChevronsUp } from "lucide-react";
import { levels } from "../engine/navigation/lift";
import { patch, useAtlasFields } from "../store";

export function FlightControls() {
  const { thirdPerson, nav, altitude, falling, switching } = useAtlasFields(
    "thirdPerson",
    "nav",
    "altitude",
    "falling",
    "switching",
  );
  const [frames, setFrames] = useState<Pose[]>([]);
  function select(value: string) {
    if (!nav) return;
    const [start, end] = frames;
    if (value === "mark") {
      const frame = nav.frame();
      if (frame) setFrames(start && !end ? [start, frame] : [frame]);
    } else if (value === "stop") nav.interruptShot();
    else if (value === "play" && start && end) nav.replayShot(start, end);
    else if (value === "reverse" && start && end) nav.replayShot(end, start);
    else if (value === "clear") {
      nav.interruptShot();
      setFrames([]);
    } else if (levels.some((height) => height === Number(value)))
      nav.level(Number(value));
  }
  return (
    <div className="pointer-events-auto absolute bottom-0 left-1/2 flex -translate-x-1/2 items-center gap-0.5 surface p-0.5 max-sm:bottom-28 max-sm:left-0 max-sm:translate-x-0">
      <button
        className="tool px-2"
        title="Switch flight camera (B)"
        aria-label="Third-person flight"
        aria-pressed={thirdPerson}
        onClick={() => patch({ thirdPerson: !thirdPerson })}
      >
        <Camera size={16} />
        <span className="hidden sm:block">{thirdPerson ? "3rd" : "1st"}</span>
      </button>
      <label
        className="relative flex min-h-8 cursor-pointer items-center gap-1 rounded-lg px-2 tabular-nums focus-within:outline-2 focus-within:outline-sun hover:text-sun pointer-coarse:min-h-11"
        title="Flight level (1–4)"
      >
        <ChevronsUp size={14} className="text-sun" />
        <span data-altitude={Math.round(altitude)}>
          {Math.round(altitude)} m
        </span>
        <select
          aria-label="Flight level"
          disabled={switching}
          className="absolute inset-0 w-full cursor-pointer opacity-0"
          value=""
          onChange={(e) => {
            select(e.target.value);
            e.currentTarget
              .closest("main")
              ?.querySelector("canvas")
              ?.focus({ preventScroll: true });
          }}
        >
          <option value="" disabled>
            Flight level
          </option>
          {levels.map((n, i) => (
            <option value={n} key={n}>
              {["Street", "Rooftops", "District", "Skyline"][i]} · {n} m
            </option>
          ))}
          <optgroup label="Camera shot · this flight">
            <option value="mark">
              {frames.length === 1 ? "Save end view" : "Save start view"}
            </option>
            {frames.length === 2 && (
              <>
                <option value="play">Replay shot</option>
                <option value="reverse">Reverse shot</option>
                <option value="stop">Stop shot</option>
              </>
            )}
            {!!frames.length && (
              <option value="clear">Clear saved views</option>
            )}
          </optgroup>
        </select>
      </label>
      <button
        className="tool px-2"
        title="Gravity / hover (G)"
        aria-label="Gravity"
        aria-pressed={falling}
        onClick={() => nav?.drop()}
      >
        <ArrowDownToLine size={16} />
        <span className="hidden lg:block">{falling ? "Falling" : "Hover"}</span>
      </button>
    </div>
  );
}
