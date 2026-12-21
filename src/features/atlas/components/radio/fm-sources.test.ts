import { it, expect } from "vitest";
import { createReceiver } from "../../radio/receiver";
import { channels, readCatalogue } from "../../radio/catalogue";
import { fmSources } from "./fm-sources";

it("offers a reviewed station only while authorised, available and not overridden", () => {
  const stations = readCatalogue(
    [
      {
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
      },
    ],
    0,
  );
  const state = { ...createReceiver().snapshot(), stations };
  expect(fmSources(state).broadcasts).toEqual([91900]);
  expect(fmSources({ ...state, checkedAt: 100000 }).broadcasts).toEqual([]);
  expect(
    fmSources({ ...state, dial: { ...state.dial, mapped: [91900] } })
      .broadcasts,
  ).toEqual([]);
  expect(
    fmSources({ ...state, current: stations[0], onDial: true, status: "error" })
      .broadcasts,
  ).toEqual([]);
});
