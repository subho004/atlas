// @vitest-environment node
import { expect, it, vi } from "vitest";
import { discover } from "../search/retrieval";
import { subscribe } from "./events";
import { arrive, expectArrival } from "./arrival";
import { journeys } from "./journeys";

vi.mock("server-only", () => ({}));
for (const m of journeys.filter((m) => m.category === "Search")) {
  it("grounds the search hints for " + m.title + " in actual arrivals", () => {
    for (const step of m.steps) {
      const rule = step.any[0];
      if (rule.event !== "search") continue;
      const q = step.hint?.match(/“([^”]+)”/)?.[1];
      if (!q) throw new Error(step.text);
      const place = discover({ q, x: 0, y: 0, scope: "district" }).page
        .items[0];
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
        expect(fn.mock.calls[0][0].tags).toContain(rule.value);
      } finally {
        stop();
      }
    }
  });
}
