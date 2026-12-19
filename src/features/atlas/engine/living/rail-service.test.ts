import { expect, it } from "vitest";
import { departures, railService, trainAge } from "./rail-service";
import type { Profile } from "./types";

function calls(at: string, profile: Profile = "Calendar") {
  const rows = departures(Date.parse(at + "+05:30"), profile);
  return rows?.[0].calls.map((call) => call.time);
}

it.each([
  ["2026-12-18", "06:10:30", "06:22:40"],
  ["2026-12-19", "06:10:30", "06:22:40"],
  ["2026-12-20", "07:10:30", "07:22:40"],
  ["2026-12-21", "05:15:30", "05:27:40"],
  ["2026-12-22", "06:10:30", "06:22:40"],
])("selects the first local departures on %s in IST", (date, south, north) => {
  expect(calls(date + "T05:00")).toEqual([south, north]);
});

it("runs both Monday early services and starts each band once", () => {
  expect(calls("2026-12-21T05:30")).toEqual(["05:45:30", "05:57:40"]);
  expect(calls("2026-12-18T09:13:30")).toEqual(["09:13:30", "09:16:10"]);
  expect(calls("2026-12-18T09:13:30.001")).toEqual(["09:19:00", "09:16:10"]);
  expect(calls("2026-12-18T09:16:11")).toEqual(["09:19:00", "09:21:40"]);
  expect(calls("2026-12-18T10:19:31")?.[0]).toBe("10:25:30");
  expect(calls("2026-12-18T16:50:31")?.[0]).toBe("16:56:00");
});

it("uses the Saturday pattern on modelled holidays and honours profile overrides", () => {
  expect(calls("2026-12-25T06:12")?.[0]).toBe("06:35:30");
  expect(calls("2026-12-25T06:12", "Weekday")?.[0]).toBe("06:30:30");
  expect(calls("2027-11-01T05:00")?.[0]).toBe("06:10:30");
  expect(calls("2026-12-18T06:12", "Weekend")?.[0]).toBe("06:35:30");
  expect(calls("2026-12-20T05:00", "Holiday")?.[0]).toBe("06:10:30");
  expect(calls("2026-12-20T05:00", "Weekday")?.[0]).toBe("06:10:30");
});

it("keeps the last RV Road train into the next civil day and rolls over directions separately", () => {
  const at = (stamp: string) =>
    departures(Date.parse(stamp + "+05:30"), "Calendar");
  expect(calls("2026-12-19T23:04:40")).toEqual(["23:15:30", "23:04:40"]);
  const tonight = at("2026-12-19T23:58");
  expect(tonight?.[0].calls).toEqual([
    { time: "00:05:30", tomorrow: true, boarding: false },
    { time: "07:22:40", tomorrow: true, boarding: false },
  ]);
  const next = at("2026-12-20T00:05:31");
  expect(next?.[0].calls[0]).toEqual({
    time: "07:10:30",
    tomorrow: false,
    boarding: false,
  });
  expect(next?.[1].calls[0].time).toBe("00:07:40");
  expect(at("2026-12-20T00:07:16")?.[1].calls[0].boarding).toBe(true);
  expect(calls("2026-12-21T00:15")).toEqual(["05:15:30", "05:27:40"]);
});

it("has no phantom trains before opening or during the overnight gap", () => {
  expect(calls("2025-08-09T13:35")).toBeUndefined();
  const ms = Date.parse("2026-12-21T02:30+05:30");
  const service = railService(ms, "Calendar");
  if (!service) throw Error("Missing Monday schedule");
  expect(trainAge(service, ms, 0, 100)).toBeUndefined();
  expect(trainAge(service, ms, 1, 100)).toBeUndefined();
});

it("does not bring forward Monday commuter service on launch day", () => {
  expect(calls("2025-08-11T00:15")).toEqual(["06:40:30", "06:52:40"]);
  expect(calls("2025-08-11T05:15")).toEqual(["06:40:30", "06:52:40"]);
});
