import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { perimeter } from "../construction";
import paint from "./living/painted-crossings.json";
import { indexObstacles } from "./navigation/obstacles";
import { clearApproaches } from "./crossing-aprons";
const load = (path: string) =>
  JSON.parse(readFileSync("public/atlas/" + path + ".json", "utf8"));
it("keeps both approaches aligned when a pole obstructs the centre and outer strips", () => {
  const ends = clearApproaches(
    { x: 0, y: 0, u: 1, v: 0, half: 4 },
    { footBlocked: (x) => Math.abs(x - 0.44) > 0.1, obstructed: () => false },
  );
  expect(ends).toEqual([
    { a: 0.44, b: -4.65 },
    { a: 0.44, b: 4.65 },
  ]);
});
it("pairs more clear pavement approaches across the released crossing set", () => {
  const data = load("data");
  const access = indexObstacles({
    ...data,
    buildings: [...data.buildings, ...perimeter],
    trunks: load("tiles/trees"),
    poles: load("tiles/poles"),
    fixtures: load("tiles/fixtures"),
    deck: load("metro"),
    shops: load("tiles/tileset").extras.shopLights,
  });
  const counts = [0, 0, 0];
  for (const [x, y, u, v, width] of paint) {
    const ends = clearApproaches(
      { x: x / 100, y: y / 100, u: u / 10000, v: v / 10000, half: width / 20 },
      access,
    );
    counts[ends.length]++;
    for (const { a, b } of ends)
      expect(access.footBlocked(a, b, 0.58)).toBe(false);
  }
  expect(counts).toEqual([44, 317, 887]);
});
