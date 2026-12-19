import { z } from "zod";
import { missions } from "./catalogue";
import { features, type Mission } from "./types";

export const registry = new Map(missions.map((m) => [m.id, m]));
const key = "atlas.discovery";
const version = 1;
const ids = z
  .array(z.string().refine((id) => registry.has(id)))
  .max(missions.length)
  .refine((a) => new Set(a).size === a.length);
const schema = z.object({
  version: z.literal(version),
  active: z.string().optional(),
  step: z.int().nonnegative(),
  metres: z.number().nonnegative().max(10000),
  completed: ids,
  shown: ids.refine((a) => a.every((id) => (registry.get(id)?.stage ?? 6) < 6)),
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
    shown: [],
    features: [],
    locations: [],
  };
}
export function eligible(m: Mission, s: Progress) {
  return (
    (s.completed.length >= m.stage - 1 || s.shown.includes(m.id)) &&
    (m.after ?? []).every((id) => s.completed.includes(id))
  );
}
export function boarding(m: Mission, step: number) {
  if (m.steps[step]?.any.some((r) => r.event === "dropoff")) return 0;
  if (!m.steps[step]?.any.some((r) => r.event === "journey")) return step;
  const i = m.steps
    .slice(0, step)
    .findLastIndex((s) => s.any.some((r) => r.event === "board"));
  return Math.max(0, i);
}
export function readProgress(): Progress {
  try {
    const s = schema.parse(JSON.parse(sessionStorage.getItem(key) ?? "null"));
    const prior: string[] = [];
    for (const id of s.completed) {
      const m = registry.get(id);
      if (!m || !eligible(m, { ...s, completed: prior })) return empty();
      prior.push(id);
    }
    if (!s.active) return { ...s, step: 0, metres: 0 };
    const m = registry.get(s.active);
    if (!m || !eligible(m, s) || !m.steps[s.step]) return empty();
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
        version,
        active,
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
