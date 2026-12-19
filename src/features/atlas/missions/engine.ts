import { create } from "zustand";
import { signals, type Mission, type Step } from "./types";
import { subscribe, type Evidence } from "./events";
import {
  registry,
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
  return eligible(m, s) && !m.requires.some((f) => s.unavailable.includes(f));
}
export function startMission(id: string) {
  const s = get(),
    m = registry.get(id);
  if (!s.ready || s.active || !m || !isUnlocked(m, s)) return;
  set({
    active: id,
    step: 0,
    metres: 0,
    rideMetres: 0,
    suggestion: undefined,
    notice: undefined,
  });
}
const reset = { active: undefined, step: 0, metres: 0, rideMetres: 0 };
export function abandonMission() {
  set({ ...reset, notice: undefined });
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
    id && registry.get(id)?.requires.some((f) => unavailable.includes(f));
  set({
    unavailable,
    ...(blocked(s.suggestion) ? { suggestion: undefined } : {}),
    ...(blocked(s.active)
      ? { ...reset, notice: "Mission stopped · feature unavailable" }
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
  if (step.target) {
    const { x, y, radius } = step.target;
    if (Math.hypot(x - (e.x ?? Infinity), y - (e.y ?? Infinity)) > radius)
      return false;
  }
  return step.any.some(
    (r) =>
      r.event === e.event &&
      (r.value === undefined || r.value === e.value) &&
      amount >= (r.min ?? 0),
  );
}
export function track(
  context: () => { x: number; y: number; blocked: boolean } = () => ({
    x: 0,
    y: 0,
    blocked: false,
  }),
) {
  let last = 0,
    ride: string | undefined,
    selected: string | undefined;
  set({ ...initial, ...readProgress(), ready: true }, true);
  const stop = subscribe((signal) => {
    const ctx = context();
    if (
      ctx.blocked &&
      ["traffic", "animal", "bird", "pedestrian", "crossing", "yield"].includes(
        signal.event,
      )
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
    if ((e.event === "destination" || e.event === "dropoff") && !ride) return;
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
      !["exit", "rideDistance", "radioFallback"].includes(e.event)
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
      let i = s.step;
      if (e.event === "rideDistance" && ride && ride === e.value)
        changes.rideMetres = e.amount;
      if (
        e.event === "routeCancelled" &&
        m.steps[i]?.any.some((r) => r.event === "dropoff")
      )
        Object.assign(changes, {
          step: 0,
          notice: "Route cancelled · choose a new destination",
        });
      if (e.event === "exit" && boarding(m, i) !== i) {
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
      if (step && matches(step, e, amount)) {
        if (i + 1 < m.steps.length)
          Object.assign(changes, { step: i + 1, metres: 0, notice: undefined });
        else {
          const replay = s.completed.includes(m.id);
          Object.assign(changes, reset, {
            notice: replay
              ? m.title + " · replay complete"
              : m.badge + " · +" + m.points + " pts",
            completed: replay ? s.completed : [...s.completed, m.id],
          });
        }
      } else if (travel && m.steps[s.step].any.some((r) => r.event === e.event))
        changes.metres = amount;
    }
    if (Object.keys(changes).length) set(changes);
  });
  const unsub = useMissions.subscribe((s, old) => {
    if (
      s.completed !== old.completed ||
      s.features !== old.features ||
      s.locations !== old.locations ||
      s.shown !== old.shown ||
      s.active !== old.active ||
      s.step !== old.step ||
      Math.floor(s.metres) !== Math.floor(old.metres)
    )
      saveProgress(s);
  });
  return () => {
    stop();
    unsub();
    set(initial, true);
  };
}
