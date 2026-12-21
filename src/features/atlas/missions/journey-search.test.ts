// @vitest-environment node
import { regional } from "./regional";
import { expect, it, vi } from "vitest";
import { discover } from "../search/retrieval";
import { subscribe } from "./events";
import { arrive, expectArrival } from "./arrival";
import { journeys } from "./journeys";

vi.mock("server-only", () => ({}));
for (const m of [
  ...journeys.filter((m) => m.category === "Search"),
  ...regional,
]) {
  it("grounds the search hints for " + m.title + " in actual arrivals", () => {
    let x = 0,
      y = 0;
    for (const step of m.steps) {
      const rule = step.any[0];
      if (rule.event !== "search") continue;
      const q = step.hint?.match(/“([^”]+)”/)?.[1];
      if (!q) throw new Error(step.text);
      const place = discover({
        q,
        x,
        y,
        scope: regional.includes(m) ? "city" : "district",
      }).page.items[0];
      expect(place.inScene).toBe(true);
      const fn = vi.fn();
      const stop = subscribe(fn);
      try {
        expectArrival(place, place, q);
        arrive({ ...place, x: place.x + 10 }, place);
        expect(fn).not.toHaveBeenCalled();
        arrive(place, place);
        arrive(place, place);
        expect(fn).toHaveBeenCalledTimes(1);
        expect(
          step.any.some((r) => fn.mock.calls[0][0].tags.includes(r.value)),
        ).toBe(true);
        if (regional.includes(m)) {
          x = place.x;
          y = place.y + (place.y < -1700 ? 340 : -340);
        }
      } finally {
        stop();
      }
    }
  });
}
