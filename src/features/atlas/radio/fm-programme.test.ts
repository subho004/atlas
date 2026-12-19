import { expect, it } from "vitest";
import { markets } from "./fm-guide";
import { channels, readCatalogue } from "./catalogue";
import { programme, liveStation } from "./fm-programme";

const city = markets[0];
const fixture = {
  ...channels[0],
  provider: "station",
  kind: "live",
  distribution: false,
  attributionRequired: true,
  station: "Indigo",
  fm: { city: "Bengaluru", khz: 91900 },
  asset: "https://example.org/live",
  sourceUrl: "https://example.org/",
  licence: "Direct station agreement",
  licenceUrl: "https://example.org/terms",
  technical: "tested",
  expiresAt: new Date(100000).toISOString(),
};
it("only resolves a tested, unexpired station matching the guide, city and frequency", () => {
  const approved = readCatalogue([fixture], 0);
  expect(approved).toHaveLength(1);
  expect(programme(approved, city, 91900, 42)?.item).toBe(approved[0]);
  expect(liveStation(approved, markets[1], 91900, 42)).toBeUndefined();
  expect(liveStation(approved, city, 92700, 42)).toBeUndefined();
  expect(liveStation(approved, city, 91900, 100000)).toBeUndefined();
  for (const patch of [
    { technical: "pending" },
    { applicationPlayback: false },
    { fm: { city: "Bengaluru", khz: 91901 } },
    { station: "Other" },
  ]) {
    expect(
      liveStation(
        readCatalogue([{ ...fixture, ...patch }], 0),
        city,
        91900,
        42,
      ),
    ).toBeUndefined();
  }
});
it("assigns different simultaneous scores to adjacent Bengaluru presets and rejoins the clock", () => {
  const keys = Object.keys(city.stations).map(Number);
  for (let now = 0; now < 288000; now += 1000) {
    const list = keys.map((f) => programme(channels, city, f, now)?.item.id);
    if (list.some((id, i) => !id || id === list[(i + 1) % list.length]))
      throw Error("duplicate at " + now);
  }
  const a = programme(channels, city, 91900, 5000)!;
  expect(a.offset).toBe(5);
  expect(programme(channels, city, 91900, 101000)?.item).not.toBe(a.item);
  expect(programme(channels, city, 91900, 293000)).toEqual(a);
});
