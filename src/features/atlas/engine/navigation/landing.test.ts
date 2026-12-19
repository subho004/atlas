import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { walkViews } from "../../walk-views";
import { indexObstacles, type District } from "./obstacles";

// Replay the same static collision index as Walk, including roadside fittings.
it("resolves every named destination and keeps the street cameras on their measured verges", () => {
  const read = (name: string) =>
    JSON.parse(readFileSync("public/atlas/" + name + ".json", "utf8"));
  const data = read("data") as District & {
    places: { x: number; y: number }[];
  };
  const map = indexObstacles({
    ...data,
    trunks: read("tiles/trees"),
    poles: read("tiles/poles"),
    fixtures: read("tiles/fixtures"),
    deck: read("metro"),
  });
  for (const { name, x, y } of walkViews)
    expect(map.spawn(x, y), name).toEqual({ x, y });
  for (const { x, y } of data.places) {
    const p = map.spawn(x, y);
    expect(Math.max(Math.abs(p.x), Math.abs(p.y))).toBeLessThan(2046);
  }
});
