import { entry, restoreLibrary, removeMission } from "./library";
import { recordsTravel, travelAfter } from "./travel";
import { verify } from "./custom";
import { create } from "zustand";
import { signals, type Mission, type Step } from "./types";
import { subscribe, type Evidence } from "./events";
import {
  registry,
  isCustom,
  eligible,
  empty,
  boarding,
  readProgress,
  saveProgress,
  type Progress,
} from "./session";

type State = Progress & {
  suggestion?: string;
  notice?: string;
  verifying?: boolean;
  ready: boolean;
  unavailable: string[];
  rideMetres: number;
};
const initial: State = {
  ...empty(),
  ready: false,
  unavailable: [],
  rideMetres: 0,
};
export const useMissions = create<State>(() => initial);
const { getState: get, setState: set } = useMissions;
export function points(s: State) {
  return s.completed.reduce((n, id) => n + (registry.get(id)?.points ?? 0), 0);
}
export function isUnlocked(m: Mission, s: State) {
  return (
    eligible(m, s) &&
    !s.unavailable.includes(m.id) &&
    !m.requires.some((f) => s.unavailable.includes(f))
  );
}
function record(
  s: Progress,
  id: string,
  action: Progress["history"][number]["action"],
) {
  return [
    { id, action, travel: action === "Started" ? undefined : s.travel },
    ...s.history.slice(0, 39),
  ];
}
export function startMission(id: string) {
  if (!isCustom(id)) begin(id);
}
export async function startCustom(id: string, signal: AbortSignal) {
  const saved = entry(id);
  if (!saved) throw Error("This mission is no longer available.");
  await verify(saved.draft, signal);
  signal.throwIfAborted();
  if (entry(id) !== saved) throw Error("Library changed. Try again.");
  begin(id);
  if (get().active !== id)
    throw Error("Finish your active mission or check feature availability.");
}
export function deleteCustom(id: string) {
  const s = get();
  if (!entry(id) || s.active === id)
    throw Error("Abandon this mission before deleting it.");
  removeMission(id);
  set({
    completed: s.completed.filter((v) => v !== id),
    history: s.history.filter((h) => h.id !== id),
  });
}
function begin(id: string) {
  const s = get(),
    m = registry.get(id);
  if (!s.ready || s.active || !m || !isUnlocked(m, s)) return;
  const limit = entry(id)?.draft.limit;
  set({
    active: id,
    travel: recordsTravel(m) ? "Visits only" : undefined,
    deadline: limit ? Date.now() + limit * 60000 : undefined,
    history: record(s, id, "Started"),
    step: 0,
    metres: 0,
    rideMetres: 0,
    suggestion: undefined,
    notice: undefined,
  });
}
const reset = {
  travel: undefined,
  deadline: undefined,
  verifying: false,
  active: undefined,
  step: 0,
  metres: 0,
  rideMetres: 0,
};
export function abandonMission() {
  const s = get();
  if (s.active)
    set({
      ...reset,
      notice: undefined,
      history: record(s, s.active, "Abandoned"),
    });
}
export function clearNotice() {
  set({ notice: undefined });
}
export function dismissSuggestion() {
  set({ suggestion: undefined });
}

export function availability(unavailable: string[]) {
  const s = get();
  const blocked = (id?: string) =>
    id &&
    (unavailable.includes(id) ||
      registry.get(id)?.requires.some((f) => unavailable.includes(f)));
  set({
    unavailable,
    ...(blocked(s.suggestion) ? { suggestion: undefined } : {}),
    ...(blocked(s.active)
      ? {
          ...reset,
          history: record(s, s.active!, "Interrupted"),
          notice: "Mission stopped · feature unavailable",
        }
      : {}),
  });
}
export function suggest(ids: string[]) {
  const s = get();
  if (!s.ready || s.active || s.notice || s.suggestion) return;
  for (const id of ids) {
    const m = registry.get(id);
    if (!m || s.shown.includes(id) || s.completed.includes(id) || m.stage >= 6)
      continue;
    const shown = [...s.shown, id];
    if (!isUnlocked(m, { ...s, shown })) continue;
    set({ shown, suggestion: id });
    break;
  }
}
function matches(step: Step, e: Evidence, amount: number) {
  if (e.event === "exit" && e.value === "interrupted") return false;
  if (step.target) {
    const { x, y, radius } = step.target;
    if (Math.hypot(x - (e.x ?? Infinity), y - (e.y ?? Infinity)) > radius)
      return false;
  }
  return step.any.some(
    (r) =>
      r.event === e.event &&
      (r.value === undefined ||
        r.value === e.value ||
        e.tags?.includes(r.value)) &&
      amount >= (r.min ?? 0),
  );
}
export function track(
  context: () => {
    x: number;
    y: number;
    blocked: boolean;
    weather?: string;
  } = () => ({
    x: 0,
    y: 0,
    blocked: false,
  }),
) {
  let last = 0,
    ride: string | undefined,
    selected: string | undefined;
  restoreLibrary();
  const prior = readProgress();
  const saved = entry(prior.active);
  if (!saved?.draft.limit) prior.deadline = undefined;
  const controller = new AbortController();
  set({ ...initial, ...prior, verifying: !!saved }, true);
  function interrupt(message: string) {
    const s = get();
    if (s.active)
      set({
        ...reset,
        history: record(s, s.active, "Interrupted"),
        notice: message,
      });
  }
  function expire() {
    const s = get();
    if (s.active && s.deadline && Date.now() >= s.deadline)
      interrupt("Time is up · try this mission again");
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  function schedule() {
    clearTimeout(timer);
    const { active, deadline } = get();
    if (active && deadline)
      timer = setTimeout(expire, Math.max(0, deadline - Date.now()));
  }
  if (saved) {
    const original = saved.id;
    void verify(saved.draft, controller.signal)
      .then(() => {
        if (
          !controller.signal.aborted &&
          get().active === original &&
          get().verifying
        )
          set({ verifying: false });
      })
      .catch(() => {
        if (
          !controller.signal.aborted &&
          get().active === original &&
          get().verifying
        )
          interrupt("Could not verify saved places · retry from My missions");
      });
  }
  const stop = subscribe((signal) => {
    expire();
    const run = get();
    // A jump during verification still counts, even while objective credit is paused.
    if (signal.event === "relocate") {
      if (run.active && run.travel) {
        const travel = travelAfter(run.travel, signal);
        if (travel !== run.travel) set({ travel });
      }
      return;
    }
    if (run.verifying) return;
    const ctx = context();
    if (
      ctx.blocked &&
      [
        "streetPerson",
        "streetMotor",
        "streetAnimal",
        "traffic",
        "animal",
        "bird",
        "pedestrian",
        "crossing",
        "yield",
      ].includes(signal.event)
    )
      return;
    const e =
      signal.x === undefined ? { ...signal, x: ctx.x, y: ctx.y } : signal;
    const s = get();
    if (
      !s.ready ||
      last >= e.sequence ||
      s.unavailable.includes(signals[e.event])
    )
      return;
    last = e.sequence;
    if (e.event === "board") {
      ride = e.value;
      if (
        !s.active &&
        !s.shown.includes("dropoff") &&
        !s.completed.includes("dropoff")
      ) {
        dismissSuggestion();
        suggest(["dropoff"]);
      }
    }
    if (
      ["destination", "dropoff", "driving", "routeCancelled", "exit"].includes(
        e.event,
      ) &&
      !ride
    )
      return;
    if (e.event === "rideDistance" && (!ride || e.value !== ride)) return;
    if (e.event === "exit" && e.value !== "interrupted" && e.value !== ride)
      return;
    if (["board", "exit", "routeCancelled"].includes(e.event))
      selected = undefined;
    if (e.event === "destination") selected = e.value;
    if (e.event === "dropoff") {
      if (!selected || selected !== e.value) return;
      selected = undefined;
    }
    if (e.event === "journey" && (!ride || e.value !== ride)) return;
    if (e.event === "exit") ride = undefined;
    const m = s.active ? registry.get(s.active) : undefined;
    const changes: Partial<State> = {};
    const feature = signals[e.event];
    if (
      !s.features.includes(feature) &&
      !["routeCancelled", "exit", "rideDistance", "radioFallback"].includes(
        e.event,
      )
    )
      changes.features = [...s.features, feature];
    if (
      (e.event === "search" ||
        e.event === "visit" ||
        (e.event === "dropoff" &&
          e.value !== "Short ride" &&
          !/^Stop [2-4]$/.test(e.value ?? "") &&
          e.value !== "Map pin")) &&
      e.value &&
      !s.locations.includes(e.value) &&
      s.locations.length < 100
    )
      changes.locations = [...s.locations, e.value];
    if (m) {
      if (s.travel) {
        const method = travelAfter(s.travel, e);
        if (method !== s.travel) changes.travel = method;
      }
      let i = s.step;
      if (e.event === "rideDistance" && ride && ride === e.value)
        changes.rideMetres = e.amount;
      if (
        e.event === "routeCancelled" &&
        m.steps[i]?.any.some(
          (r) =>
            r.event === "dropoff" ||
            (r.event === "driving" && r.value === "reroute"),
        )
      )
        Object.assign(changes, {
          step: Math.max(
            0,
            m.steps
              .slice(0, i)
              .findLastIndex((step) =>
                step.any.some((r) => r.event === "destination"),
              ),
          ),
          notice: "Route cancelled · choose a new destination",
        });
      if (
        e.event === "exit" &&
        boarding(m, i) !== i &&
        (e.value === "interrupted" ||
          !m.steps[i].any.some((r) => r.event === "exit"))
      ) {
        Object.assign(changes, {
          step: boarding(m, i),
          rideMetres: 0,
          notice: "Trip interrupted · board again to retry",
        });
      }
      const travel = e.event === "walk" || e.event === "listen";
      const amount = (e.amount ?? 0) + (travel ? s.metres : 0);
      while (m.steps[i]?.optional && !matches(m.steps[i], e, amount)) i++;
      const step = m.steps[i];
      if (
        step &&
        (!step.weather || step.weather === ctx.weather) &&
        matches(step, e, amount)
      ) {
        if (i + 1 < m.steps.length)
          Object.assign(changes, { step: i + 1, metres: 0, notice: undefined });
        else {
          const replay = s.completed.includes(m.id);
          const completedRun = { ...s, ...changes };
          Object.assign(changes, reset, {
            notice:
              (replay
                ? m.title + " · replay complete"
                : isCustom(m.id)
                  ? m.title + " · mission complete"
                  : m.badge + " · +" + m.points + " pts") +
              (completedRun.travel ? " · " + completedRun.travel : ""),
            history: record(
              completedRun,
              m.id,
              replay ? "Replayed" : "Completed",
            ),
            completed: replay ? s.completed : [...s.completed, m.id],
          });
        }
      } else if (
        travel &&
        m.steps[s.step].any.some((r) => r.event === e.event)
      ) {
        const current = m.steps[s.step];
        if (
          (!current.weather || current.weather === ctx.weather) &&
          matches(current, e, Infinity)
        )
          changes.metres = amount;
      }
    }
    if (Object.keys(changes).length) set(changes);
  });
  const unsub = useMissions.subscribe((s, old) => {
    if (s.deadline !== old.deadline) schedule();
    if (
      s.completed !== old.completed ||
      s.features !== old.features ||
      s.locations !== old.locations ||
      s.shown !== old.shown ||
      s.active !== old.active ||
      s.travel !== old.travel ||
      s.step !== old.step ||
      Math.floor(s.metres) !== Math.floor(old.metres)
    )
      saveProgress(s);
  });
  if (
    saved?.draft.limit &&
    (!prior.deadline || prior.deadline > Date.now() + saved.draft.limit * 60000)
  )
    interrupt("Invalid mission timer · restart from My missions");
  expire();
  schedule();
  set({ ready: true });
  return () => {
    controller.abort();
    clearTimeout(timer);
    stop();
    unsub();
    set(initial, true);
  };
}
