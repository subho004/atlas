import { expect, it } from "vitest";
import { ist } from "./climate";
import { atRate, browserTime, clockTime, lastInstant } from "./clock";

const midnight = Date.parse("2026-12-31T23:59:00+05:30");
it("uses wall time only when live, retaining the instant through pause and speed changes", () => {
  expect(clockTime(null, 300, midnight)).toBe(midnight);
  const clock = atRate(null, 60, 300, midnight);
  expect(clockTime(clock, 300, 0)).toBe(midnight);
  expect(ist(clockTime(clock, 1300, 0))).toBe("2027-01-01T00:00");
  const faster = atRate(clock, 3600, 1300, 0);
  expect(clockTime(faster, 1300, 0)).toBe(midnight + 60000);
  const paused = atRate(faster, 0, 3300, 0);
  expect(ist(clockTime(paused, 9400, 0))).toBe("2027-01-01T02:00");
  const resumed = atRate(paused, 1, 10000, 0);
  expect(clockTime(resumed, 10900, 0)).toBe(paused.instant + 900);
});
it("bounds the clock at the last supported local date even after a long frame", () => {
  const clock = atRate(null, 600, 0, lastInstant - 1);
  expect(clockTime(clock, 20000, 0)).toBe(lastInstant);
  expect(ist(lastInstant)).toBe("2100-12-31T23:59");
});

it("maps browser civil time to the same Bengaluru hour across day boundaries", () => {
  const utc = Date.parse("2026-12-31T23:40Z");
  expect(ist(browserTime(utc, -60))).toBe("2027-01-01T00:40");
  expect(ist(browserTime(utc, 480))).toBe("2026-12-31T15:40");
  expect(browserTime(utc, -330)).toBe(utc);
});
