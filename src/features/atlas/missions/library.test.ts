import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  addMission,
  decode,
  entry,
  restoreLibrary,
  share,
  useLibrary,
} from "./library";
import {
  startCustom,
  deleteCustom,
  track,
  useMissions,
  points,
  availability,
} from "./engine";
import { emit } from "./events";
import { eligible, registry } from "./session";
import { type Draft } from "./custom";
import { findPlaces } from "../search/client";
vi.mock("../search/client", () => ({ findPlaces: vi.fn() }));
const draft: Draft = {
  title: "Park to office",
  difficulty: "Easy",
  limit: 1,
  description: "",
  stops: [
    {
      id: "park",
      name: "Cubbon Park",
      query: "Cubbon Park",
      x: -4854,
      y: 6864,
      instructions: "",
      action: "visit",
    },
    {
      id: "office",
      name: "Urban Vault 468",
      query: "urbanvault468",
      x: 1046,
      y: -402,
      instructions: "",
      action: "weather",
    },
  ],
};
const signal = new AbortController().signal;
const state = useMissions.getState;
let stop: () => void;
beforeEach(() => {
  vi.mocked(findPlaces).mockResolvedValue({
    next: null,
    items: draft.stops.map((s) => ({
      ...s,
      category: "place",
      address: "",
      locality: "",
      aliases: [],
      sources: ["test"],
      inScene: true,
      reason: "exact",
      score: 1,
      distance: 0,
    })),
  });
  stop = track();
});
afterEach(() => {
  stop();
  vi.useRealTimers();
  vi.restoreAllMocks();
  localStorage.clear();
  sessionStorage.clear();
  restoreLibrary();
});
it("resumes verified objectives without awarding points or unlocking built-in stages", async () => {
  const id = await addMission(draft, signal);
  await startCustom(id, signal);
  emit("weather", { value: "Rain" });
  expect(state().step).toBe(0);
  emit("visit", { x: -4854, y: 6864 });
  expect(state().step).toBe(1);
  const end = state().deadline;
  stop();
  stop = track();
  await vi.waitFor(() => expect(state().verifying).toBe(false));
  expect(state()).toMatchObject({ active: id, step: 1, deadline: end });
  emit("visit", { x: 1046, y: -402 });
  emit("weather", { value: "Rain", x: 0, y: 0 });
  expect(state().step).toBe(2);
  emit("weather", { value: "Rain", x: 1046, y: -402 });
  expect(state().completed).toEqual([id]);
  expect(points(state())).toBe(0);
  expect(eligible({ ...registry.get(id)!, stage: 2 }, state())).toBe(false);
  deleteCustom(id);
  expect(state().completed).toEqual([]);
  expect(registry.has(id)).toBe(false);
});
it("expires an idle run and restores a fresh timer on replay", async () => {
  vi.useFakeTimers();
  const id = await addMission(draft, signal);
  await startCustom(id, signal);
  expect(() => deleteCustom(id)).toThrow();
  vi.advanceTimersByTime(60001);
  expect(state().active).toBeUndefined();
  expect(state().notice).toContain("Time is up");
  await startCustom(id, signal);
  expect(state().deadline).toBe(Date.now() + 60000);
  availability(["weather"]);
  expect(state().active).toBeUndefined();
  expect(state().deadline).toBeUndefined();
});
it("accepts versioned shares, rejects duplicates and unsafe definitions", async () => {
  const file = (text: string) => new File([text], "route.json");
  const restored = await decode(file(share(draft)));
  const id = await addMission(restored, signal);
  expect(entry(id)?.draft).toEqual(draft);
  await expect(
    addMission({ ...draft, title: "Renamed" }, signal),
  ).rejects.toThrow(/already/);
  await expect(decode(file('{"version":2}'))).rejects.toThrow();
  await expect(decode(file("x".repeat(65537)))).rejects.toThrow(/64 KB/);
});
it("protects unreadable storage and changes made in another tab", async () => {
  localStorage.setItem("atlas.missions.v1", "[]");
  await expect(addMission(draft, signal)).rejects.toThrow(/another tab/);
  localStorage.setItem("atlas.missions.v1", "bad");
  restoreLibrary();
  expect(useLibrary.getState().error).toBeTruthy();
  await expect(addMission(draft, signal)).rejects.toThrow(/unavailable/);
  expect(localStorage.getItem("atlas.missions.v1")).toBe("bad");
});

it("requires the selected POI, an actual boarded auto journey and a separate final arrival", async () => {
  const id = await addMission(
    {
      ...draft,
      stops: [
        draft.stops[0],
        { ...draft.stops[1], action: "discover" },
        { ...draft.stops[0], action: "auto" },
      ],
    },
    signal,
  );
  await startCustom(id, signal);
  emit("visit", { x: -4854, y: 6864 });
  emit("search", { value: "Urban Vault 468", tags: ["site/other"] });
  expect(state().step).toBe(1);
  emit("search", { value: "Urban Vault 468", tags: ["site/office"] });
  emit("journey", { value: "auto", amount: 50 });
  expect(state().step).toBe(2);
  emit("board", { value: "auto" });
  emit("journey", { value: "auto", amount: 24 });
  emit("exit", { value: "auto" });
  expect(state().step).toBe(2);
  emit("board", { value: "auto" });
  emit("journey", { value: "auto", amount: 25 });
  emit("exit", { value: "auto" });
  expect(state().step).toBe(4);
  emit("visit", { x: -4854, y: 6864 });
  expect(state().completed).toEqual([id]);
});

it("keeps assisted visits distinct from a walk on replay and across reload", async () => {
  const id = await addMission(draft, signal);
  await startCustom(id, signal);
  emit("relocate", { value: "jump" });
  emit("visit", draft.stops[0]);
  stop();
  stop = track();
  await vi.waitFor(() => expect(state().verifying).toBe(false));
  expect(state().travel).toBe("Assisted");
  emit("walk", { amount: 2 });
  emit("visit", draft.stops[1]);
  emit("weather", { value: "Rain", ...draft.stops[1] });
  expect(state().history[0]).toMatchObject({
    action: "Completed",
    travel: "Assisted",
  });
  await startCustom(id, signal);
  emit("visit", draft.stops[0]);
  emit("walk", { amount: 5 });
  emit("visit", draft.stops[1]);
  emit("weather", { value: "Clear", ...draft.stops[1] });
  stop();
  stop = track();
  expect(state().history[0]).toMatchObject({
    action: "Replayed",
    travel: "Continuous walk",
  });
  expect(state().history[2].travel).toBe("Assisted");
  expect(state().completed).toEqual([id]);
});

it("never labels an interrupted or mixed journey as a continuous walk", async () => {
  const id = await addMission(draft, signal);
  await startCustom(id, signal);
  emit("visit", draft.stops[0]);
  emit("walk", { amount: 2 });
  emit("board", { value: "auto" });
  emit("walk", { amount: 2 });
  expect(state().travel).toBe("Mixed travel");
  const saved = JSON.parse(sessionStorage.getItem("atlas.discovery") ?? "{}");
  delete saved.travel; // pre-attribution session
  sessionStorage.setItem("atlas.discovery", JSON.stringify(saved));
  stop();
  stop = track();
  await vi.waitFor(() => expect(state().verifying).toBe(false));
  emit("walk", { amount: 2 });
  expect(state()).toMatchObject({ active: id, step: 1, travel: "Resumed" });
});
