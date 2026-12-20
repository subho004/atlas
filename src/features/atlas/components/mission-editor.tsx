import { useState, useRef } from "react";
import { ArrowUp, ArrowDown, X } from "lucide-react";
import { actions, type Draft, type Stop } from "../missions/custom";
import { MissionStop } from "./mission-stop";

type Row = { key: number; stop: Stop };
type MissionEditorProps = {
  onSave: (d: Draft) => Promise<void>;
  onCancel: () => void;
};
export function MissionEditor({ onSave, onCancel }: MissionEditorProps) {
  const [stops, setStops] = useState<Row[]>([]);
  const sequence = useRef(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  function update(index: number, change: Partial<Stop>) {
    setStops(
      stops.map((s, i) =>
        i === index ? { ...s, stop: { ...s.stop, ...change } } : s,
      ),
    );
  }
  function reorder(next: Row[]) {
    if (next.length)
      next[0] = { ...next[0], stop: { ...next[0].stop, action: "visit" } };
    setStops(next);
  }
  function move(i: number, j: number) {
    const next = [...stops];
    [next[i], next[j]] = [next[j], next[i]];
    reorder(next);
  }
  return (
    <form
      aria-label="Mission editor"
      className="grid gap-3 text-xs"
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        const data = new FormData(e.currentTarget);
        setBusy(true);
        setError("");
        try {
          await onSave({
            title: String(data.get("title")).trim(),
            description: String(data.get("description")).trim(),
            difficulty: data.get("difficulty") as Draft["difficulty"],
            limit: Number(data.get("limit")),
            stops: stops.map((row) => row.stop),
          });
        } catch (err) {
          setError(
            err instanceof Error ? err.message : "Could not save this mission.",
          );
        } finally {
          setBusy(false);
        }
      }}
    >
      <fieldset disabled={busy} className="grid min-w-0 gap-3">
        <label className="grid gap-1">
          Mission title
          <input
            className="field"
            aria-label="Mission title"
            name="title"
            maxLength={80}
            required
            pattern=".*\S.*"
          />
        </label>
        <label className="grid gap-1">
          Description
          <textarea
            className="field py-2"
            name="description"
            maxLength={500}
            rows={2}
          />
        </label>
        <div className="grid grid-cols-2 gap-2">
          <label className="grid gap-1">
            Difficulty
            <select className="field" name="difficulty">
              <option>Easy</option>
              <option>Moderate</option>
              <option>Hard</option>
            </select>
          </label>
          <label className="grid gap-1">
            Limit (minutes)
            <input
              className="field"
              type="number"
              aria-label="Time limit in minutes"
              name="limit"
              min={0}
              max={180}
              step={1}
              placeholder="No limit"
            />
          </label>
        </div>
        <div className="flex justify-between">
          <strong>Route</strong>
          <span>{stops.length} / 10 stops</span>
        </div>
        <p className="text-mist">
          Choose a start and at least one destination. The first stop always
          uses Visit location.
        </p>
        {stops.map(({ key, stop }, i) => (
          <div
            className="grid min-w-0 gap-2 rounded-xl bg-white/5 p-2"
            key={key}
          >
            <div className="flex items-center gap-1">
              <strong className="min-w-0 flex-1 wrap-anywhere">
                <span className="text-sun">{i === 0 ? "Start" : i + 1} · </span>
                {stop.name}
              </strong>
              {i > 0 && (
                <button
                  type="button"
                  className="tool"
                  aria-label={"Move stop " + (i + 1) + " up"}
                  onClick={() => move(i, i - 1)}
                >
                  <ArrowUp size={14} />
                </button>
              )}
              {i < stops.length - 1 && (
                <button
                  type="button"
                  className="tool"
                  aria-label={"Move stop " + (i + 1) + " down"}
                  onClick={() => move(i, i + 1)}
                >
                  <ArrowDown size={14} />
                </button>
              )}
              <button
                type="button"
                className="tool"
                aria-label={"Remove stop " + (i + 1)}
                onClick={() => reorder(stops.filter((_, j) => i !== j))}
              >
                <X size={14} />
              </button>
            </div>
            {i > 0 && (
              <select
                className="field"
                aria-label={"Objective " + (i + 1)}
                value={stop.action}
                onChange={(e) =>
                  update(i, { action: e.target.value as Stop["action"] })
                }
              >
                {Object.entries(actions).map(([value, name]) => (
                  <option key={value} value={value}>
                    {name}
                  </option>
                ))}
              </select>
            )}
            <input
              className="field"
              placeholder="Optional instructions"
              aria-label={"Instructions " + (i + 1)}
              maxLength={240}
              value={stop.instructions}
              onChange={(e) => update(i, { instructions: e.target.value })}
            />
          </div>
        ))}
        {stops.length < 10 && (
          <MissionStop
            onAdd={(stop) =>
              setStops([...stops, { key: sequence.current++, stop }])
            }
          />
        )}
        {error && (
          <p role="alert" className="text-sun">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-3">
          <button className="tool px-2" type="button" onClick={onCancel}>
            Cancel
          </button>
          <button
            className="tool bg-sun px-3 text-ink hover:text-ink disabled:opacity-50"
            type="submit"
            disabled={stops.length < 2}
          >
            {busy ? "Checking route…" : "Save mission"}
          </button>
        </div>
      </fieldset>
      {busy && (
        <button type="button" className="tool px-2" onClick={onCancel}>
          Cancel validation
        </button>
      )}
    </form>
  );
}
