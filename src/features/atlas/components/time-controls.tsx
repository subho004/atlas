import { solarBearing } from "../engine/solar";
import { atRate, rates } from "../clock";
import { changeTime, climate, ist } from "../climate";
import { patch, useConditions } from "../store";

export function TimeControls() {
  const s = useConditions();
  const [date, time] = ist(s.now).split("T");
  function seek(ms: number | null, reset: boolean) {
    if (ms === null && !s.clock) return;
    const now = ms ?? Date.now();
    patch((state) => ({
      now,
      clock: ms === null ? null : { instant: ms, started: 0, rate: 0 },
      replay: state.ride?.riding ? state.replay : state.replay + 1,
      ...(reset ? climate(now) : {}),
    }));
  }
  function set(value: string, reset = false) {
    const ms = changeTime(value);
    if (ms !== undefined) seek(ms, reset);
  }
  return (
    <div className="grid gap-3">
      <div className="flex items-center justify-between">
        <div>
          Bengaluru · IST
          <p className="text-xs text-mist tabular-nums">
            Sun altitude {s.sun}° · {solarBearing(s.azimuth)}
          </p>
        </div>
        <button
          className="tool px-4"
          aria-pressed={s.clock === null}
          onClick={() => seek(null, true)}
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
        aria-valuetext={time + " IST"}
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
      <div
        role="group"
        aria-label="Time speed"
        className="grid grid-cols-5 gap-1 rounded-xl bg-white/5 p-1 text-xs tabular-nums"
      >
        {rates.map((rate) => (
          <button
            className="tool"
            key={rate}
            aria-pressed={(s.clock?.rate ?? 1) === rate}
            onClick={() => {
              if ((s.clock?.rate ?? 1) === rate) return;
              const clock = atRate(
                s.clock,
                rate,
                performance.now(),
                Date.now(),
              );
              patch({ clock, now: clock.instant });
            }}
          >
            {rate ? rate + "×" : "Pause"}
          </button>
        ))}
      </div>
    </div>
  );
}
