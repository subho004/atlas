import { Camera, ArrowDownToLine, ChevronsUp } from "lucide-react";
import { levels } from "../engine/navigation/lift";
import { patch, useAtlas } from "../store";

export function FlightControls() {
  const { thirdPerson, nav, altitude, falling, switching } = useAtlas();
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
            nav?.level(Number(e.target.value));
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
