import { phases, yards } from "../construction";
import { ist } from "../climate";
import { patch, useAtlas } from "../store";

export function SiteReplay() {
  const site = useAtlas((s) =>
    s.worksite
      ? yards.find((y) => Math.hypot(y.x - s.x, y.y + 17 - s.y) < 136)
      : undefined,
  );
  if (!site) return null;
  return (
    <fieldset className="grid grid-cols-2 gap-1 rounded-lg border border-white/15 p-2">
      <legend className="px-1 text-xs font-medium text-sun">{site.name}</legend>
      <p className="col-span-2 mb-1 text-xs text-mist">
        Replay a simulated stage. Sets city date, 10:00 IST and 1× speed. Rain
        pauses work.
      </p>
      {phases.map((label, i) => {
        const day = new Date(Date.parse(site.start) + (90 * i + 7) * 86400000);
        if (day.getUTCDay() === 0) day.setUTCDate(day.getUTCDate() + 1);
        const now = day.getTime() + 16200000;
        return (
          <button
            className="tool flex-col gap-0 bg-white/5 py-1 text-xs"
            key={label}
            onClick={() =>
              patch({
                now,
                clock: { instant: now, rate: 1, started: performance.now() },
              })
            }
          >
            {label}
            <span className="text-mist">{ist(now).slice(0, 10)}</span>
          </button>
        );
      })}
    </fieldset>
  );
}
