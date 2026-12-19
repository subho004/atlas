import type { Mission } from "./types";

export function area(m: Mission) {
  return m.steps.find((s) => s.target)?.target ?? m.area;
}

export function missionKind(m: Mission) {
  return m.category === "Advanced"
    ? "Expedition"
    : m.requires.includes("ride")
      ? "Journey"
      : m.steps.some((s) => s.target)
        ? "Field trip"
        : m.steps.every((s) =>
              s.any.every((r) =>
                [
                  "traffic",
                  "animal",
                  "pedestrian",
                  "bird",
                  "streetAnimal",
                  "streetPerson",
                  "streetMotor",
                  "inspect",
                ].includes(r.event),
              ),
            )
          ? "Observation"
          : m.steps.length === 1
            ? "Introduction"
            : "Challenge";
}

type Context = {
  x: number;
  y: number;
  walk: boolean;
  riding: boolean;
  features: string[];
  previous?: string;
  shown: string[];
};

export function nearby(m: Mission, c: Pick<Context, "x" | "y">) {
  const p = area(m);
  return p ? Math.hypot(c.x - p.x, c.y - p.y) : Infinity;
}

export function recommend(pool: Mission[], ctx: Context) {
  const score = (m: Mission) => {
    const distance = nearby(m, ctx);
    const mode = ctx.riding ? "ride" : ctx.walk ? "movement" : "flight";
    return (
      (m.requires.includes(mode) ? 4 : 0) +
      (m.requires.some((f) => !ctx.features.includes(f)) ? 3 : 0) +
      Math.max(0, 6 - distance / 100) -
      (ctx.previous === m.category ? 3 : 0) -
      (ctx.shown.includes(m.id) ? 6 : 0)
    );
  };
  return pool
    .map((m) => ({ m, rank: score(m) }))
    .sort((a, b) => b.rank - a.rank)
    .map((row) => row.m);
}

export function daily(pool: Mission[], date: string) {
  const rank = (id: string) => {
    let n = 0;
    for (const ch of date + id) n = Math.imul(n ^ ch.charCodeAt(0), 16777619);
    return n >>> 0;
  };
  const result: Mission[] = [];
  for (const m of [...pool].sort((a, b) => rank(a.id) - rank(b.id))) {
    if (!result.some((item) => item.category === m.category)) result.push(m);
    if (result.length === 5) break;
  }
  return result;
}
