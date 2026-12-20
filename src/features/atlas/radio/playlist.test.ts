import { it, expect } from "vitest";
import { advance, priorityGain } from "./playlist";
import { channels } from "./catalogue";

it("avoids repeats and expired rights in shuffle and honours previous track", () => {
  const [a, b, c] = channels.filter((t) => t.station === "Canopy FM");
  const expired = { ...a, id: "expired", expiresAt: new Date(1).toISOString() };
  const set = [a, b, c, expired, channels[1]];
  expect(advance(set, a, 1, true, [a.id, b.id], 2)).toBe(c);
  expect(advance(set, a, -1, true, [a.id, b.id], 2)).toBe(b);
  expect(advance(set, c, 1, false, [], 2)).toBe(a);
  expect(advance([expired], expired, 1, false, [], 2)).toBeUndefined();
});
it("suppresses camera music by default and gives speech and notices priority", () => {
  expect(priorityGain(true, false, false, false)).toBe(0);
  expect(priorityGain(true, true, false, false)).toBe(1);
  expect(priorityGain(false, false, false, true)).toBeLessThan(1);
  expect(priorityGain(false, false, true, true)).toBeLessThan(
    priorityGain(false, false, false, true),
  );
});
