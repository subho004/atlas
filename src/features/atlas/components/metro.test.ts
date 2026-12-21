import { yellowTrack } from "../engine/living/rail-map";
import { readFileSync } from "node:fs";
import { it, expect } from "vitest";
import { metroPlace, metroSchema } from "./metro";
import { placeSchema } from "../search/contracts";

it("links all mapped stations and entrances to covered destinations", () => {
  const { routes, stations } = metroSchema.parse(
    JSON.parse(readFileSync("public/atlas/metro-stations.json", "utf8")),
  );
  expect(routes).toHaveLength(6);
  expect(new Set(stations.map((s) => s.placeId)).size).toBe(83);
  const origin = { x: 0, y: 0 };
  for (const s of stations) {
    expect(metroPlace(s, origin)).toMatchObject({
      id: s.placeId,
      inScene: true,
    });
    for (const door of s.entrances) {
      const place = metroPlace(s, origin, door);
      expect(place).toMatchObject({
        x: door.x,
        y: door.y,
        id: door.source,
        inScene: true,
      });
      if (!door.ref) expect(place.name).toContain("Unlabelled");
    }
  }
  const additions = placeSchema
    .array()
    .parse(JSON.parse(readFileSync("data/metro-places.json", "utf8")));
  expect(additions).toHaveLength(32);
  for (const record of additions)
    expect(stations.find((s) => s.placeId === record.id)).toMatchObject({
      x: record.x,
      y: record.y,
    });
});
it("moves both Yellow services along all stations and retires trains overnight", () => {
  const { routes, stations } = metroSchema.parse(
    JSON.parse(readFileSync("public/atlas/metro-stations.json", "utf8")),
  );
  const tracks = routes
    .filter((r) => r.line === "Yellow")
    .map((r) =>
      yellowTrack(
        r.points,
        stations.filter((s) => s.lines.includes("Yellow")),
      ),
    );
  expect(tracks.map((t) => t.direction).sort()).toEqual([0, 1]);
  for (const t of tracks) {
    expect(t.stops).toHaveLength(16);
    expect(t.stops.slice(1).every((s, i) => s - t.stops[i] > 300)).toBe(true);
    const at = Date.parse("2026-12-15T08:10:00+05:30");
    const morning = t.positions(at, "Weekday");
    expect(morning.length).toBeGreaterThan(2);
    expect(morning).not.toEqual(t.positions(at + 45000, "Weekday"));
    expect(t.positions(at - 6 * 3600000, "Weekday")).toEqual([]);
  }
});
