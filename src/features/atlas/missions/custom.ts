import { z } from "zod";
import { inCoverage, inDistrict } from "../coverage";
import { nearest } from "../engine/navigation/landing";
import { loadWalkCell } from "../engine/navigation/regional-walk";
import { findPlaces } from "../search/client";
import { useAtlas } from "../store";
import { dependencies } from "./define";
import type { Mission, Step } from "./types";

export const actions = {
  visit: "Visit location",
  discover: "Discover via search",
  walk: "Walk 25 m nearby",
  auto: "Ride an auto then visit",
  traffic: "Observe traffic nearby",
  weather: "Change weather here",
} as const;
export type Action = keyof typeof actions;
const stopSchema = z
  .strictObject({
    id: z.string().trim().min(1).max(180),
    name: z.string().trim().min(1).max(240),
    query: z.string().trim().min(2).max(200),
    x: z.number().finite(),
    y: z.number().finite(),
    action: z.custom<Action>(
      (a) => typeof a === "string" && Object.hasOwn(actions, a),
      "Choose a supported objective.",
    ),
    instructions: z.string().trim().max(240),
  })
  .refine((s) => inCoverage(s.x, s.y), "Choose a place inside Atlas coverage.");
export type Stop = z.infer<typeof stopSchema>;
const draftSchema = z
  .strictObject({
    title: z.string().trim().min(1, "Give your mission a title.").max(80),
    description: z.string().trim().max(500),
    difficulty: z.enum(["Easy", "Moderate", "Hard"]),
    limit: z.int().min(0).max(180),
    stops: z
      .array(stopSchema)
      .min(2, "Choose a start and a destination.")
      .max(10),
  })
  .refine((d) => d.stops[0]?.action === "visit", "Start with a visit.")
  .refine(
    (d) =>
      d.stops.every(
        (s, i) =>
          !i ||
          s.id !== d.stops[i - 1].id ||
          s.action !== d.stops[i - 1].action,
      ),
    "Change the place or objective for consecutive stops.",
  );
export type Draft = z.infer<typeof draftSchema>;
export function parseDraft(input: unknown): Draft {
  const parsed = draftSchema.safeParse(input);
  if (!parsed.success) throw Error(parsed.error.issues[0].message);
  return parsed.data;
}
export function fingerprint(d: Draft) {
  return JSON.stringify(d.stops.map((s) => [s.id, s.action]));
}

async function checkStreet(s: Stop, signal: AbortSignal) {
  const { x, y } = s;
  const data = inDistrict(x, y)
    ? useAtlas.getState().data
    : await loadWalkCell(x, y, [], signal);
  const p = { x: 0, y: 0 };
  const nearby = data?.roads.some(({ line, width }) => {
    if (s.action === "traffic" && (width ?? 0) < 3) return false;
    for (let i = 1; i < line.length; i++) {
      nearest(x, y, line[i - 1], line[i], p);
      if (Math.hypot(x - p.x, y - p.y) < 150) return true;
    }
    return false;
  });
  if (!nearby)
    throw Error("Choose a stop near a mapped street for " + s.name + ".");
}
export async function verify(d: Draft, signal: AbortSignal): Promise<Draft> {
  try {
    return await resolveStops(
      d,
      AbortSignal.any([signal, AbortSignal.timeout(20000)]),
    );
  } catch (error) {
    if (error instanceof Error && error.name === "TimeoutError")
      throw Error("Place checks timed out. Check your connection and retry.");
    throw error;
  }
}
async function resolveStops(d: Draft, signal: AbortSignal) {
  const draft = parseDraft(d);
  for (const s of draft.stops) {
    signal.throwIfAborted();
    const page = await findPlaces(
      { q: s.query, x: s.x, y: s.y, scope: "city", limit: 25 },
      signal,
    );
    const hit = page.items.find((p) => p.id === s.id);
    if (
      !hit?.inScene ||
      hit.name !== s.name ||
      !inCoverage(hit.x, hit.y) ||
      Math.hypot(hit.x - s.x, hit.y - s.y) > 0.1
    ) {
      throw Error(
        "Choose " +
          s.name +
          " again from the current Bengaluru search results.",
      );
    }
    s.x = hit.x;
    s.y = hit.y;
    if (s.action === "walk" || s.action === "traffic")
      await checkStreet(s, signal);
  }
  signal.throwIfAborted();
  return draft;
}
function objectives(s: Stop): Step[] {
  const { name, x, y, action, instructions } = s;
  const here = { name, x, y, radius: 180 };
  const hint = (text: string) => [instructions, text].filter(Boolean).join(" ");
  const visit: Step = {
    text: "Visit " + name,
    target: { ...here, radius: 90 },
    any: [{ event: "visit" }],
    hint: hint("Move within 90 m of the marker in Fly or Walk."),
  };
  switch (action) {
    case "visit":
      return [visit];
    case "discover":
      return [
        {
          text: "Find " + name + " via Places",
          hint: hint(
            "Search for “" +
              s.query +
              "” in Places and select " +
              name +
              ". Wait for arrival.",
          ),
          any: [{ event: "search", value: "site/" + s.id }],
        },
      ];
    case "auto":
      return [
        {
          text: "Board an auto",
          hint: hint("In Walk, approach an auto and board it."),
          any: [{ event: "board", value: "auto" }],
        },
        {
          text: "Ride at least 25 m and exit",
          hint: hint(
            "Any auto ride counts. Visit " +
              name +
              " separately after exiting.",
          ),
          any: [{ event: "journey", value: "auto", min: 25 }],
        },
        visit,
      ];
    case "weather":
      return [
        visit,
        {
          text: "Change the weather near " + name,
          target: here,
          hint: hint(
            "Stay within 180 m and choose another weather setting in Environment.",
          ),
          any: [{ event: "weather" }],
        },
      ];
    case "traffic":
      return [
        visit,
        {
          text: "Watch traffic near " + name,
          target: here,
          hint: hint(
            "Switch to Walk or descend to Street. Look toward a passing vehicle within 42 m. Stay within 180 m of the stop.",
          ),
          any: [{ event: "traffic" }],
        },
      ];
    case "walk":
      return [
        visit,
        {
          text: "Walk 25 m near " + name,
          target: here,
          hint: hint("Move on foot within 180 m of the stop."),
          any: [{ event: "walk", min: 25 }],
        },
      ];
  }
}
export function compile(d: Draft, id: string): Mission {
  const steps = d.stops.flatMap(objectives);
  const { name, x, y } = d.stops[0];
  return {
    id,
    title: d.title,
    description: d.description,
    category: "My missions",
    stage: 1,
    area: { name, x, y },
    difficulty: d.difficulty,
    minutes: d.limit || d.stops.length * 2,
    requires: dependencies(steps),
    steps,
    points: 0,
    badge: d.title,
  };
}
