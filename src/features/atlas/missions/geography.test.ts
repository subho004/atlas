import { nearShore } from "./shore";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { indexObstacles } from "../engine/navigation/obstacles";
import { walkViews } from "../walk-views";
import { tours } from "../quick-tours";
import { survey } from "./geo-survey";
import { missions } from "./catalogue";
import { geography } from "./geography";
import type { District } from "../data";

const released = (file: string) =>
  JSON.parse(readFileSync("public/atlas/" + file + ".json", "utf8"));
const district: District = released("data");
const trunks: number[][] = released("tiles/trees");

it("lands every city tour on an unobstructed verge within its objective", () => {
  const streets = indexObstacles({
    ...district,
    trunks,
    deck: released("metro"),
    poles: released("tiles/poles"),
    fixtures: released("tiles/fixtures"),
  });
  const seen = new Set<string>();
  for (const { target } of missions.flatMap((m) => m.steps)) {
    if (!target) continue;
    seen.add(target.name);
    const shortcut = [...tours, ...district.places].find(
      (p) => p.name === target.name,
    )!;
    expect(shortcut).toBeDefined();
    const place = walkViews.find((p) => p.name === target.name) ?? shortcut;
    const { x, y } = streets.spawn(place.x, place.y);
    expect(streets.obstructed(x, y, 0.6)).toBe(false);
    expect(Math.hypot(target.x - x, target.y - y), target.name).toBeLessThan(
      target.radius,
    );
  }
  expect(seen.size).toBeGreaterThan(12);
});

it("classifies rotated footprints and respects cutoffs for measured traits", () => {
  expect(
    survey(
      {
        ring: [
          [0, 0],
          [2, 2],
          [12, -8],
          [10, -10],
        ],
        height: 18,
        flag: "levels",
        id: "a",
      },
      [
        [0, 1],
        [0, 2],
        [6, 26],
        [6, 27],
      ],
    ),
  ).toEqual(["tall", "levels", "small", "long", "simple", "green"]);
});
it("offers multiple roofs matching every required inspection in the release", () => {
  const needed = new Set(
    geography.flatMap((m) =>
      m.steps.flatMap((s) =>
        s.any.filter((r) => r.event === "inspect").map((r) => r.value),
      ),
    ),
  );
  const hits = new Map<string, number>();
  const park = district.places.find((p) => p.name === "Swabhiman Park")!;
  for (const b of district.buildings) {
    const [x, y] = b.ring[0];
    const nearPark = Math.hypot(x - park.x, y - park.y) < 190;
    const tags = survey(b, nearPark ? trunks : []);
    for (const tag of tags) {
      const count = (hits.get(tag) ?? 0) + 1;
      hits.set(tag, count);
      if (count >= 5) needed.delete(tag);
    }
    if (!needed.size) break;
  }
  expect([...needed]).toEqual([]);
});

it("has several matching footprints inside each restricted building survey", () => {
  for (const step of geography.flatMap((m) => m.steps)) {
    const area = step.target;
    if (!area || !step.any.some((r) => r.event === "inspect")) continue;
    const candidates = district.buildings.filter((b) => {
      if (
        !b.ring.every(
          ([x, y]) => Math.hypot(x - area.x, y - area.y) <= area.radius,
        )
      )
        return false;
      const tags = survey(b, trunks);
      return step.any.some((rule) => tags.some((tag) => tag === rule.value));
    });
    expect(candidates.length, area.name).toBeGreaterThan(2);
  }
});

it("accepts the dry Agara landing, not an inland walk, for the dawn route", () => {
  const streets = indexObstacles({ ...district, trunks });
  const landing = streets.spawn(314.7, 569.64);
  expect(streets.surface(landing.x, landing.y).depth).toBeLessThan(0.1);
  expect(nearShore(district.water, landing.x, landing.y)).toBe(true);
  expect(nearShore(district.water, 0, 0)).toBe(false);
  expect(
    nearShore(
      [
        [
          [0, 0],
          [200, 0],
        ],
      ],
      100,
      45,
    ),
  ).toBe(true);
  expect(
    nearShore(
      [
        [
          [0, 0],
          [200, 0],
        ],
      ],
      100,
      46,
    ),
  ).toBe(false);
});
