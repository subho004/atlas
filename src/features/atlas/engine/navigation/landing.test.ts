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
  const shop = map.approach(-220.03, -121.36);
  const distance = Math.hypot(shop.x + 220.03, shop.y + 121.36);
  expect(distance).toBeGreaterThan(8);
  expect(distance).toBeLessThan(35);
  expect(map.obstructed(shop.x, shop.y, 0.6)).toBe(false);
  for (const { name, x, y } of walkViews)
    expect(map.spawn(x, y), name).toEqual({ x, y });
  for (const { x, y } of data.places) {
    const p = map.spawn(x, y);
    expect(Math.max(Math.abs(p.x), Math.abs(p.y))).toBeLessThan(2046);
  }
});

it("keeps a clear sightline along the auto-rickshaw approach", () => {
  const poles = JSON.parse(
    readFileSync("public/atlas/tiles/poles.json", "utf8"),
  ) as number[][];
  const view = walkViews.find((v) => v.name === "Auto-rickshaw route")!;
  const yaw = (view.bearing * Math.PI) / 180;
  for (const [x, y] of poles) {
    const dx = x - view.x,
      dy = y - view.y;
    const ahead = dx * Math.sin(yaw) + dy * Math.cos(yaw);
    if (ahead > 0 && ahead < 6)
      expect(Math.abs(dx * Math.cos(yaw) - dy * Math.sin(yaw))).toBeGreaterThan(
        ahead * 0.25,
      );
  }
});
