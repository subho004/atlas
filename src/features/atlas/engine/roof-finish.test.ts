import { readFileSync } from "node:fs";
import { it, expect } from "vitest";
import { finishes } from "./finishes";
import { roofFinish } from "./roof-finish";

it("targets HSR and regional roof colours after linear byte packing and excludes non-roof materials", () => {
  const city = readFileSync("pipeline/mesh_city.py", "utf8");
  const colours = city.split("ROOFS = [")[1].split("]")[0];
  const rgb = Array.from(colours.matchAll(/\((\d+),(\d+),(\d+)\)/g), (match) =>
    match.slice(1).map(Number),
  );
  const keys = Array.from(roofFinish.matchAll(/roofKey==(\d+)/g), (match) =>
    Number(match[1]),
  );
  expect(rgb).toHaveLength(14);
  function matches(colour: number[]) {
    const [r, g, b] = colour.map((channel) =>
      Math.round(255 * Math.pow(channel / 255, 2.2)),
    );
    return (
      r > 255 * 0.35 &&
      r < 255 * 0.82 &&
      r > g &&
      keys.includes((r << 16) | (g << 8) | b)
    );
  }
  for (const colour of rgb) expect(matches(colour), colour.join()).toBe(true);
  for (const colour of [
    [193, 180, 159],
    [176, 162, 133],
    [230, 224, 195],
    [213, 206, 186],
    [238, 225, 187],
    [252, 236, 176],
  ])
    expect(matches(colour)).toBe(false);
  expect(finishes).toContain(roofFinish);
});
