import { useState, useRef, useEffect } from "react";
import { patch } from "../store";
import { entry } from "../missions/library";
import { area, missionKind } from "../missions/discovery";
import {
  ArrowRight,
  Check,
  ChevronDown,
  Flag,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import {
  abandonMission,
  dismissSuggestion,
  startMission,
  startCustom,
  useMissions,
} from "../missions/engine";
import { features, type Mission } from "../missions/types";

type MissionsCardProps = { mission: Mission; pinned?: boolean };

export function MissionsCard({
  mission: m,
  pinned = false,
}: MissionsCardProps) {
  const state = useMissions();
  const saved = entry(m.id);
  const [error, report] = useState("");
  const [busy, setBusy] = useState(false);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  const active = state.active === m.id;
  const done = state.completed.includes(m.id);
  const unavailable =
    state.unavailable.includes(m.id) ||
    m.requires.some((f) => state.unavailable.includes(f));
  const start = async (event: React.MouseEvent<HTMLButtonElement>) => {
    const dialog = event.currentTarget.closest("dialog");
    if (saved) {
      report("");
      setBusy(true);
      request.current = new AbortController();
      try {
        await startCustom(m.id, request.current.signal);
      } catch (err) {
        report(
          err instanceof Error ? err.message : "Cannot start this mission.",
        );
        return;
      } finally {
        setBusy(false);
      }
    } else startMission(m.id);
    if (dialog && useMissions.getState().active === m.id) {
      // The native close event is queued. Restore shortcut ownership now.
      dialog.close();
      patch({ panel: null });
      dialog
        .closest("main")
        ?.querySelector("canvas")
        ?.focus({ preventScroll: true });
    }
  };
  const action = active ? (
    <button className="tool px-2 text-mist" onClick={() => abandonMission()}>
      Abandon mission
    </button>
  ) : state.active ? (
    <p className="text-mist">Finish or abandon your current mission first.</p>
  ) : unavailable ? (
    <p>Unavailable</p>
  ) : (
    <button
      aria-label={`${done ? "Replay" : "Start"} ${m.title}`}
      className="tool bg-sun px-3 text-ink hover:bg-snow hover:text-ink"
      disabled={busy}
      onClick={start}
    >
      {busy ? "Checking…" : done ? "Replay" : "Start"}{" "}
      {done ? <RotateCcw size={14} /> : <ArrowRight size={14} />}
    </button>
  );
  return (
    <article
      className={
        pinned ? "rounded-xl border border-sun/35 bg-sun/5 p-3" : "py-3"
      }
    >
      {pinned && (
        <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-sun">
          {active ? <Flag size={14} /> : <Sparkles size={14} />}
          {active ? "Active mission" : "Recommended"}
        </p>
      )}
      <div className="flex items-center justify-between gap-2 text-xs">
        <div>
          <p className="text-mist">
            {saved
              ? saved.draft.limit
                ? saved.draft.limit + " min limit"
                : "Untimed"
              : m.category + " · " + m.minutes + " min"}{" "}
            · {m.difficulty}
          </p>
          <h4 className="mt-1 text-sm font-semibold">{m.title}</h4>
        </div>
        {!active && !state.active && action}
      </div>
      {error && <p role="alert">{error}</p>}
      <details open={pinned} className="group mt-2 text-xs">
        <summary className="flex min-h-7 cursor-pointer items-center justify-between gap-2 rounded text-mist focus-visible:outline-2 focus-visible:outline-sun">
          <span className="flex items-center gap-1.5">
            {done && <Check size={14} className="text-sun" />}
            {saved
              ? (done ? "Completed · " : "") +
                saved.draft.stops.length +
                " places"
              : m.badge + " · " + m.points + " pts"}
          </span>
          <ChevronDown size={15} className="group-open:rotate-180" />
        </summary>
        <p className="mt-1 leading-relaxed text-mist">{m.description}</p>
        <p className="mt-1 text-sun">
          {missionKind(m)} · {area(m)?.name ?? "No fixed starting point"}
        </p>
        <ol className="my-3 grid gap-3">
          {m.steps.map((step, i) => {
            const current = active && state.step === i;
            const complete = active ? state.step > i : done;
            return (
              <li
                key={i + "-" + step.text}
                aria-current={current ? "step" : undefined}
                className="flex items-start gap-2 aria-current:text-sun"
              >
                <span className="grid size-5 shrink-0 place-items-center rounded-full bg-white/10 tabular-nums">
                  {complete ? <Check size={13} /> : i + 1}
                </span>
                <div className="pt-0.5 leading-snug">
                  {step.optional && "Optional · "}
                  {step.text}
                  {step.hint && !complete && (
                    <p className="mt-1 text-mist">{step.hint}</p>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
        <p className="border-t border-white/10 pt-2 text-mist">
          {saved ? "Custom" : "Stage " + m.stage} ·{" "}
          {m.requires.map((f) => features[f]).join(" · ")}
        </p>
        {state.active && <div className="mt-2">{action}</div>}
        {pinned && !active && (
          <button
            className="mt-1 tool text-mist"
            onClick={() => dismissSuggestion()}
          >
            Dismiss suggestion
          </button>
        )}
      </details>
    </article>
  );
}
