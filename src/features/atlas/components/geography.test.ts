import { DatabaseSync } from "node:sqlite";
import { expect, it } from "vitest";
import { inCoverage } from "../coverage";
import { regions } from "./geography";

it("keeps every viewpoint unique and tied to a covered record in the current release", () => {
  const db = new DatabaseSync(".atlas/places.sqlite", { readOnly: true });
  try {
    const record = db.prepare(
      "SELECT x,y,json_extract(payload,'$.name') AS name FROM sites WHERE id=?",
    );
    const seen = new Set<string>();
    for (const group of regions) {
      expect(group.areas.some(([, id]) => id === group.overview)).toBe(true);
      for (const [label, id, x, y, name] of group.areas) {
        expect(seen.has(id) || seen.has(label)).toBe(false);
        seen.add(id);
        seen.add(label);
        expect(inCoverage(x, y)).toBe(true);
        expect(record.get(id)).toEqual({ x, y, name });
      }
    }
  } finally {
    db.close();
  }
});
