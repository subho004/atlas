import { z } from "zod";
import { recordsTravel, travelLabel } from "./travel";
import { missions } from "./catalogue";
import { features, type Mission } from "./types";

export const registry = new Map(missions.map((m) => [m.id, m]));
export const isCustom = (id: string) => id.startsWith("local-");
const key = "atlas.discovery";
const version = 1;
const ids = z
  .array(z.string().max(100))
  .max(2000)
  .refine((a) => new Set(a).size === a.length);
const schema = z.object({
  version: z.literal(version),
  travel: travelLabel.optional(),
  deadline: z.number().int().positive().optional(),
  active: z.string().optional(),
  step: z.int().nonnegative(),
  metres: z.number().nonnegative().max(10000),
  completed: ids,
  history: z
    .array(
      z.object({
        id: z.string().max(100),
        travel: travelLabel.optional(),
        action: z.enum([
          "Started",
          "Completed",
          "Replayed",
          "Abandoned",
          "Interrupted",
        ]),
      }),
    )
    .max(40)
    .default([])
    .transform((entries) => entries.filter((item) => registry.has(item.id))),
  retired: z.int().min(0).max(5).default(0),
  objective: z.string().max(1200).optional(),
  shown: ids
    .transform((a) => a.filter((id) => registry.has(id)))
    .refine((a) => a.every((id) => (registry.get(id)?.stage ?? 6) < 6)),
  features: z
    .array(z.string().refine((id) => Object.hasOwn(features, id)))
    .max(Object.keys(features).length)
    .refine((a) => new Set(a).size === a.length),
  locations: z
    .array(z.string().max(240))
    .max(100)
    .refine((a) => new Set(a).size === a.length),
});
export type Progress = z.infer<typeof schema>;
export function empty(): Progress {
  return {
    version,
    step: 0,
    metres: 0,
    completed: [],
    history: [],
    retired: 0,
    shown: [],
    features: [],
    locations: [],
  };
}
export function eligible(m: Mission, s: Progress) {
  return (
    (s.completed.filter((id) => !isCustom(id)).length + s.retired >=
      m.stage - 1 ||
      s.shown.includes(m.id)) &&
    (m.after ?? []).every((id) => s.completed.includes(id))
  );
}
export function boarding(m: Mission, step: number) {
  const current = m.steps[step];
  if (
    !current?.any.some((r) =>
      [
        "destination",
        "dropoff",
        "routeCancelled",
        "journey",
        "driving",
        "rideDistance",
        "exit",
      ].includes(r.event),
    )
  )
    return step;
  const history = m.steps.slice(0, step);
  const boarded = history.findLastIndex((s) =>
    s.any.some((r) => r.event === "board"),
  );
  if (boarded >= 0) return boarded;
  const planned = history.findLastIndex((s) =>
    s.any.some((r) => r.event === "destination"),
  );
  return planned < 0 ? step : planned;
}
export function readProgress(): Progress {
  try {
    const s = schema.parse(JSON.parse(sessionStorage.getItem(key) ?? "null"));
    const prior: string[] = [];
    for (const id of s.completed) {
      const m = registry.get(id);
      if (!m) {
        if (isCustom(id)) continue;
        s.retired = Math.min(5, s.retired + 1);
        continue;
      }
      if (!eligible(m, { ...s, completed: prior })) continue;
      prior.push(id);
    }
    if (!prior.length && !s.active) s.retired = 0;
    s.completed = prior;
    if (!s.active) return { ...s, travel: undefined, step: 0, metres: 0 };
    const m = registry.get(s.active);
    if (!m || !eligible(m, s) || !m.steps[s.step])
      return { ...s, active: undefined, travel: undefined, step: 0, metres: 0 };
    // Reload resets the world position, even when the same step is recovered.
    s.travel = recordsTravel(m)
      ? s.travel === "Assisted"
        ? "Assisted"
        : "Resumed"
      : undefined;
    if (s.objective && s.objective !== signature(m, s.step)) {
      s.step = 0;
      s.metres = 0;
    }
    if (
      !m.steps[s.step].any.some(
        (r) => ["walk", "listen"].includes(r.event) && s.metres < (r.min ?? 0),
      )
    )
      s.metres = 0;
    s.step = boarding(m, s.step);
    return s;
  } catch {
    return empty();
  }
}
function signature(m: Mission, step: number) {
  const item = m.steps[step];
  return JSON.stringify([item.any, item.target, item.optional, item.weather]);
}
export function saveProgress(s: Progress) {
  try {
    const {
      version,
      active,
      step,
      metres,
      completed,
      shown,
      features,
      locations,
    } = s;
    sessionStorage.setItem(
      key,
      JSON.stringify({
        history: s.history,
        travel: active ? s.travel : undefined,
        retired: s.retired,
        objective: active ? signature(registry.get(active)!, step) : undefined,
        version,
        active,
        deadline: active ? s.deadline : undefined,
        step,
        metres,
        completed,
        shown,
        features,
        locations,
      }),
    );
  } catch {
    /* The in-memory profile still works in restricted browser contexts. */
  }
}
