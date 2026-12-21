import { sites } from "./regional";
import { expect, it } from "vitest";
import { missions } from "./catalogue";
import { dependencies } from "./define";
import { daily, recommend } from "./discovery";
import { emit, options } from "./events";
import { inspectValues } from "./geo-survey";
import { points, startMission, track, useMissions } from "./engine";
import { registry } from "./session";
import { signals, type Mission, type Signal } from "./types";

const targets = {
  City: 20,
  Architecture: 15,
  Movement: 12,
  People: 15,
  Wildlife: 12,
  Traffic: 18,
  Travel: 15,
  Environment: 15,
  Search: 12,
  Sound: 8,
  Advanced: 8,
};
const tags: Partial<Record<Signal, readonly string[]>> = {
  search: [
    ...Object.values(sites)
      .flat()
      .map((id) => "site/" + id),
    "exact",
    "partial",
    "joined",
    "typo",
    "address",
    "restaurant",
    "shop",
    "office",
    "building",
    "sources",
    "number",
  ],
  inspect: inspectValues,
  destination: ["map", "shortcut"],
  dropoff: ["map", "shortcut"],
  walk: ["first", "third", "Rain", "dawn-bank", "back-at-pavement"],
  fly: ["low", "high", "first", "third", "Rain"],
};
function signature(m: Mission) {
  return m.steps
    .filter((s) => !s.optional)
    .map((s) =>
      s.any
        .map((r) => [r.event, r.value].join("/"))
        .sort()
        .join("|"),
    )
    .join("→");
}
it("meets every category floor without location-only, threshold-only or optional variants", () => {
  for (const [category, min] of Object.entries(targets)) {
    expect(
      missions.filter((m) => m.category === category).length,
      category,
    ).toBeGreaterThanOrEqual(min);
  }
  for (const key of [
    (m: Mission) => m.id,
    (m: Mission) => m.title,
    (m: Mission) => m.badge,
    signature,
  ]) {
    const seen = new Map<string, string>();
    for (const m of missions) {
      const label = key(m)
        .toLowerCase()
        .replace(/[-\s]+/g, " ");
      expect(seen.get(label), m.id + " duplicates " + label).toBeUndefined();
      seen.set(label, m.id);
    }
  }
});
it.each(missions)(
  "validates $id against signal producers, capabilities and prerequisites",
  (m) => {
    expect(m.category in targets).toBe(true);
    expect(m.stage).toBeGreaterThan(0);
    expect(m.stage).toBeLessThanOrEqual(6);
    expect(m.description.trim()).toBeTruthy();
    expect(m.minutes).toBeGreaterThan(0);
    expect(m.points).toBeGreaterThan(0);
    expect(m.requires).toEqual(expect.arrayContaining(dependencies(m.steps)));
    for (const id of m.after ?? [])
      expect(registry.get(id)?.stage).toBeLessThan(m.stage);
    for (const step of m.steps) {
      expect(step.text.trim()).toBeTruthy();
      expect(step.any.length).toBeGreaterThan(0);
      for (const r of step.any) {
        expect(Object.hasOwn(signals, r.event)).toBe(true);
        if (r.event === "visit") expect(step.target).toBeDefined();
        if (r.min !== undefined) {
          expect([
            "fly",
            "walk",
            "listen",
            "journey",
            "rideDistance",
          ]).toContain(r.event);
          expect(r.min).toBeGreaterThan(0);
          expect(r.min).toBeLessThanOrEqual(r.event === "fly" ? 1400 : 1000);
        }
        if (r.value !== undefined) {
          const supported = [
            ...(options[r.event] ?? []),
            ...(tags[r.event] ?? []),
          ];
          if (r.event === "time" && /^([01]\d|2[0-3]):[0-5]\d$/.test(r.value))
            continue;
          expect(supported, r.event).toContain(r.value);
        }
      }
    }
  },
);
it("plays a complete ordered evidence path for every mission, granting each reward once", () => {
  sessionStorage.clear();
  const stop = track(() => ({ x: 0, y: 0, blocked: false, weather: "Rain" }));
  try {
    let total = 0;
    const state = useMissions.getState;
    for (const m of [...missions].sort((a, b) => a.stage - b.stage)) {
      startMission(m.id);
      expect(state().active, m.id).toBe(m.id);
      let vehicle = "auto";
      if (m.id === "dropoff") emit("board", { value: vehicle });
      for (const [index, step] of m.steps.entries()) {
        expect(state().step, m.id).toBe(index);
        const rule = step.any[0],
          event = rule.event;
        let value = rule.value ?? options[event]?.[0];
        if (event === "board") vehicle = value!;
        if (["exit", "rideDistance", "journey"].includes(event))
          value = vehicle;
        if (event === "dropoff" || event === "destination") value = "Test stop";
        if (event === "search") value = "Result";
        if (event === "time" && rule.value?.includes(":")) value = "day";
        emit(event, {
          value,
          tags: rule.value ? [rule.value] : [],
          amount: rule.min ?? 40,
          x: step.target?.x ?? 0,
          y: step.target?.y ?? 0,
        });
      }
      expect(state().completed.at(-1), m.id).toBe(m.id);
      total += m.points;
      expect(points(state())).toBe(total);
      if (m.requires.includes("ride")) emit("exit", { value: vehicle });
    }
  } finally {
    stop();
    sessionStorage.clear();
  }
});
it("samples different categories deterministically each Bengaluru day and favours relevant new experiences", () => {
  const ids = (day: string) => daily(missions, day).map((m) => m.id);
  expect(ids("2026-12-10")).toEqual(ids("2026-12-10"));
  expect(ids("2026-12-10")).not.toEqual(ids("2026-12-11"));
  expect(
    new Set(daily(missions, "2026-12-10").map((m) => m.category)).size,
  ).toBe(5);
  const ctx = {
    x: 498,
    y: -688,
    features: ["flight"],
    previous: "Movement",
    walk: true,
    riding: false,
    shown: [],
  };
  expect(
    recommend([registry.get("skyline")!, registry.get("city-street")!], ctx)[0]
      .id,
  ).toBe("city-street");
});
