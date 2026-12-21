import { afterEach, expect, it, vi } from "vitest";
import {
  compile,
  parseDraft,
  fingerprint,
  verify,
  type Draft,
  type Stop,
} from "./custom";
import { findPlaces } from "../search/client";
import { loadWalkCell } from "../engine/navigation/regional-walk";
import type { SearchPlace } from "../search/contracts";

vi.mock("../search/client", () => ({ findPlaces: vi.fn() }));
vi.mock("../engine/navigation/regional-walk", () => ({
  loadWalkCell: vi.fn(),
}));
afterEach(() => vi.resetAllMocks());
const start: Stop = {
  id: "hsr",
  name: "HSR Layout BDA Complex",
  query: "HSR Layout",
  x: -275.44,
  y: -139.24,
  action: "visit",
  instructions: "Start here",
};
const end: Stop = {
  id: "metro",
  name: "MG Road Metro Station",
  query: "MG Road",
  x: -3586.24,
  y: 6679.83,
  action: "discover",
  instructions: "",
};
const d: Draft = {
  title: "Market trip",
  description: "",
  limit: 0,
  difficulty: "Easy",
  stops: [start, end],
};
function place(s: Stop): SearchPlace {
  return {
    id: s.id,
    name: s.name,
    x: s.x,
    y: s.y,
    category: "place",
    inScene: true,
    address: "",
    aliases: [],
    locality: "",
    sources: ["test"],
    distance: 0,
    reason: "Exact",
    score: 1,
  };
}
function search(dest = place(end)) {
  vi.mocked(findPlaces).mockResolvedValue({
    items: [place(start), dest],
    next: null,
  });
}
it("rejects fabricated rules, unavailable actions, invalid coordinates and broken sequencing", () => {
  for (const overrides of [
    { limit: 181 },
    { limit: 0.5 },
    { title: "  " },
    { points: 1 },
    { stops: [start] },
    { stops: [end, start] },
    { stops: [start, start] },
    ...[
      { x: Infinity },
      { y: -24577 },
      { action: "metro" },
      { action: "__proto__" },
      { any: [{ event: "visit" }] },
    ].map((o) => ({ stops: [start, { ...end, ...o }] })),
  ]) {
    expect(() => parseDraft({ ...d, ...overrides })).toThrow();
  }
});
it("detects identical itineraries across title, query and limit edits", () => {
  const key = fingerprint(d);
  expect(
    fingerprint({
      ...d,
      title: "Copy",
      limit: 30,
      stops: [start, { ...end, query: "metro" }],
    }),
  ).toBe(key);
  expect(
    fingerprint({ ...d, stops: [start, { ...end, action: "walk" }] }),
  ).not.toBe(key);
});
it("resolves by city lookup, retains canonical coordinates and rejects stale results", async () => {
  const signal = new AbortController().signal;
  search();
  const corrected = await verify(
    { ...d, stops: [start, { ...end, x: end.x + 0.01 }] },
    signal,
  );
  expect(corrected).toEqual(d);
  expect(findPlaces).toHaveBeenCalledWith(
    expect.objectContaining({ q: end.query, scope: "city" }),
    expect.any(AbortSignal),
  );
  for (const o of [
    { id: "missing" },
    { name: "Other" },
    { x: end.x + 1 },
    { inScene: false },
  ]) {
    search({ ...place(end), ...o });
    await expect(verify(d, signal)).rejects.toThrow(/again/);
  }
});
it("requires a nearby street and rejects footpaths for traffic", async () => {
  search();
  const signal = new AbortController().signal;
  vi.mocked(loadWalkCell).mockResolvedValue({
    ground: [],
    buildings: [],
    water: [],
    trunks: [],
    roads: [
      {
        width: 2,
        line: [
          [-3600, 6500],
          [-3600, 6900],
        ],
      },
    ],
  });
  await expect(
    verify({ ...d, stops: [start, { ...end, action: "traffic" }] }, signal),
  ).rejects.toThrow(/street/);
  await expect(
    verify({ ...d, stops: [start, { ...end, action: "walk" }] }, signal),
  ).resolves.toBeDefined();
});
it("compiles ordered evidence, exact discovery, bounded activity and a boarded journey", () => {
  const m = compile(
    {
      ...d,
      stops: [
        start,
        end,
        { ...start, action: "auto" },
        { ...end, action: "weather" },
        { ...start, action: "walk" },
        { ...end, action: "traffic" },
      ],
    },
    "local",
  );
  expect(m.points).toBe(0);
  expect(m.steps.map((s) => s.any[0].event)).toEqual([
    "visit",
    "search",
    "board",
    "journey",
    "visit",
    "visit",
    "weather",
    "visit",
    "walk",
    "visit",
    "traffic",
  ]);
  expect(m.steps[1].any[0].value).toBe("site/metro");
  expect(m.steps[3].any[0]).toMatchObject({ value: "auto", min: 25 });
  expect(m.steps[8].target).toMatchObject({ x: start.x, y: start.y });
  expect(m.steps[0].hint).toContain("Start here");
  expect(m.requires).toEqual(
    expect.arrayContaining([
      "places",
      "ride",
      "movement",
      "weather",
      "traffic",
      "parks",
    ]),
  );
});

it("forwards cancellation through the verification deadline", async () => {
  const controller = new AbortController();
  search();
  await verify(d, controller.signal);
  const linked = vi.mocked(findPlaces).mock.calls[0][1];
  expect(linked.aborted).toBe(false);
  controller.abort();
  expect(linked.aborted).toBe(true);
});
