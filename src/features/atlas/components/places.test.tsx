import { PlaceDetails } from "./place-details";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { createNavigation } from "../engine/navigation";
import { findPlaces } from "../search/client";
import type { SearchPage, SearchPlace } from "../search/contracts";
import { useAtlas } from "../store";
import { Places } from "./places";

vi.mock("../search/client", () => ({ findPlaces: vi.fn() }));
const lookup = vi.mocked(findPlaces);
const vault: SearchPlace = {
  id: "bb059d73-b763-4ea0-9efc-27eeafb3a673",
  name: "Urban Vault",
  x: -67.52,
  y: -651.05,
  category: "coworking_space",
  locality: "HSR Layout",
  address: "",
  aliases: [],
  sources: ["district"],
  inScene: true,
  reason: "exact",
  distance: 655,
  score: 10,
};
const page: SearchPage = { items: [vault], next: null };
const button = (name: string) => screen.getByRole("button", { name });
function open() {
  // RTL drains user-event callbacks via the Jest timer bridge.
  vi.stubGlobal("jest", vi);
  vi.useFakeTimers();
  const nav = createNavigation(document.createElement("canvas"), {
    ground: Array.from({ length: 129 }, () => Array(129).fill(0)),
    water: [],
    roads: [],
    buildings: [],
    trunks: [],
  });
  useAtlas.setState({
    nav,
    x: 130,
    y: 38,
    panel: "Places",
    viewBounds: [10, -50, 300, 120],
  });
  render(<Places />);
  const user = userEvent.setup({
    advanceTimers: (ms) => vi.advanceTimersByTime(ms),
  });
  const input = screen.getByRole("searchbox", {
    name: "Search Bengaluru places",
  });
  return { user, input, go: vi.spyOn(nav, "go") };
}
async function settle() {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(250);
  });
}
afterEach(() => {
  useAtlas.getState().nav?.destroy();
  useAtlas.setState(useAtlas.getInitialState(), true);
  vi.useRealTimers();
  vi.unstubAllGlobals();
  lookup.mockReset();
});
it("debounces, cancels obsolete requests and ignores late matches", async () => {
  const { user, input } = open();
  const stale = Promise.withResolvers<SearchPage>();
  lookup
    .mockReturnValueOnce(stale.promise)
    .mockResolvedValueOnce({ items: [], next: null });
  await user.type(input, "u");
  await settle();
  expect(lookup).not.toHaveBeenCalled();
  await user.type(input, "rban");
  expect(lookup).not.toHaveBeenCalled();
  await settle();
  expect(lookup).toHaveBeenCalledTimes(1);
  expect(screen.getByRole("status")).toHaveTextContent("Searching");
  await user.type(input, " zzz");
  expect(lookup.mock.calls[0][1].aborted).toBe(true);
  await settle();
  await act(async () => stale.resolve(page));
  expect(screen.getByRole("status")).toHaveTextContent("No matching places");
  expect(
    screen.queryByRole("button", { name: vault.name }),
  ).not.toBeInTheDocument();
});
it("explains unverified numbers and retains distinct same-name results while paging", async () => {
  const branch = { ...vault, id: "other", address: "HSR Layout", x: 100 };
  lookup
    .mockResolvedValueOnce({ ...page, next: 1, fallback: "number" })
    .mockResolvedValueOnce({ items: [branch], next: null });
  const { user, input, go } = open();
  await user.type(input, "UrbanVault 468");
  await settle();
  expect(screen.getByText("No verified number match")).toBeVisible();
  expect(button(vault.name)).toHaveAccessibleDescription(/Coworking Space/);
  await user.keyboard("{Enter}");
  expect(button(vault.name)).toHaveFocus();
  expect(go).not.toHaveBeenCalled();
  await user.click(button("Show more"));
  await settle();
  expect(lookup.mock.calls[1][0].offset).toBe(1);
  const hits = screen.getAllByRole("button", { name: vault.name });
  expect(hits).toHaveLength(2);
  expect(hits[1]).toHaveFocus();
  expect(hits[1]).toHaveAccessibleDescription(/HSR Layout/);
  await user.click(input);
  await user.keyboard("{ArrowDown}{ArrowDown}{Enter}");
  expect(go).toHaveBeenCalledWith(branch.x, branch.y, 0, 0, true);
  expect(useAtlas.getState().selectedPlace?.id).toBe(branch.id);
});
it("retries visible area searches, holding the initial camera frame while telemetry changes", async () => {
  lookup
    .mockRejectedValueOnce(new Error("unavailable"))
    .mockResolvedValueOnce(page);
  const { user, input } = open();
  await user.selectOptions(screen.getByLabelText("Search area"), "view");
  await user.type(input, "Vault");
  await settle();
  expect(screen.getByRole("alert")).toBeVisible();
  act(() => useAtlas.setState({ x: 4, viewBounds: [1, 2, 3, 4] }));
  await user.click(button("Retry"));
  await settle();
  expect(lookup.mock.calls[1][0]).toMatchObject({
    scope: "view",
    bounds: [10, -50, 300, 120],
    x: 130,
    y: 38,
  });
  expect(button(vault.name)).toBeVisible();
});
it("supports map discovery without moving and keeps direct travel as the default", async () => {
  lookup.mockResolvedValue(page);
  const { user, go } = open();
  await user.click(button("Find places on map"));
  const map = button("Find places near this point");
  vi.spyOn(map, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 0, 256, 256),
  );
  await user.pointer({
    target: map,
    keys: "[MouseLeft]",
    coords: { clientX: 132, clientY: 100 },
  });
  await settle();
  expect(lookup.mock.calls[0][0]).toMatchObject({
    q: "",
    scope: "nearby",
    x: 64,
    y: 448,
  });
  expect(go).not.toHaveBeenCalled();
  await user.click(button("Clear map point"));
  const travel = button("Choose point on map");
  travel.focus();
  await user.keyboard("{Enter}");
  expect(go).toHaveBeenCalledWith(0, 0);
});
it("switches to flight before visiting a regional result on foot", async () => {
  const regional = { ...vault, x: 4500 };
  lookup.mockResolvedValue({ ...page, items: [regional] });
  const { user, input, go } = open();
  const nav = useAtlas.getState().nav!;
  const mode = vi.spyOn(nav, "mode");
  act(() => useAtlas.setState({ walk: true }));
  await user.type(input, "Urban Vault");
  await settle();
  expect(screen.getByText("Fly to area")).toBeVisible();
  await user.keyboard("{Enter}");
  expect(mode).toHaveBeenCalledWith(false);
  expect(useAtlas.getState().walk).toBe(false);
  expect(go).toHaveBeenCalledWith(regional.x, regional.y, 0, 0, true);
});
it("shows outside coverage details without clamping the camera", async () => {
  const outside = { ...vault, x: 3400, inScene: false };
  lookup.mockResolvedValue({ ...page, items: [outside] });
  const { user, input, go } = open();
  await user.selectOptions(screen.getByLabelText("Search area"), "city");
  await user.type(input, "Urban Vault");
  await settle();
  await user.keyboard("{Enter}");
  expect(go).not.toHaveBeenCalled();
  expect(useAtlas.getState().selectedPlace).toEqual(outside);
  expect(useAtlas.getState().panel).toBeNull();
});
it("retains the original unfiltered quick tours", async () => {
  const { user, go } = open();
  await user.click(button("Auto-rickshaw route"));
  expect(go).toHaveBeenCalledWith(176.36, -49, 354);
  expect(lookup).not.toHaveBeenCalled();
});

it("can widen a district search without losing the query or mixing in previous results", async () => {
  lookup
    .mockResolvedValueOnce({ items: [], next: null })
    .mockResolvedValueOnce(page);
  const { user, input } = open();
  await user.selectOptions(screen.getByLabelText("Search area"), "district");
  await user.type(input, "Vault");
  await settle();
  expect(lookup.mock.calls[0][0]).toMatchObject({
    scope: "district",
    q: "Vault",
  });
  await user.click(button("Search Bengaluru"));
  await settle();
  expect(lookup.mock.calls[1][0]).toMatchObject({ scope: "city", q: "Vault" });
  expect(button(vault.name)).toBeVisible();
});
it("supports nearby discovery with no text around the camera", async () => {
  lookup.mockResolvedValueOnce(page);
  const { user } = open();
  await user.selectOptions(screen.getByLabelText("Search area"), "nearby");
  await settle();
  expect(lookup.mock.calls[0][0]).toMatchObject({
    scope: "nearby",
    q: "",
    x: 130,
    y: 38,
  });
  expect(button(vault.name)).toBeVisible();
});
it("keeps matching details when no safe walking arrival point is available", async () => {
  lookup.mockResolvedValueOnce(page);
  const { user, input, go } = open();
  go.mockImplementation(() => {
    throw new Error("No clear road");
  });
  await user.type(input, "Urban Vault");
  await settle();
  await user.click(button(vault.name));
  expect(useAtlas.getState().selection).toMatch(/safe landing/);
  expect(useAtlas.getState().selectedPlace).toEqual(vault);
});

it("keeps the bench in frame for the park tour", async () => {
  const { user, go } = open();
  await user.click(button("Park · benches"));
  expect(go).toHaveBeenCalledWith(37.338, -443.43, 74, -14);
  expect(lookup).not.toHaveBeenCalled();
});
it("routes the boarded vehicle from quick destinations, map or search without relocating", async () => {
  const routeTo = vi.fn(() => "No connecting road");
  useAtlas.setState({
    ride: {
      available: false,
      riding: true,
      routeTo,
      enter: vi.fn(),
      exit: vi.fn(),
      brake: vi.fn(),
      release: vi.fn(),
      destination: {
        name: "Stanza Living Bilbao House",
        x: 2,
        y: 3,
        arrived: false,
        line: [[1, 2]],
        remaining: 114,
        offset: 32,
      },
      suggested: { x: 60, y: 5, name: "Stop" },
    },
  });
  const { user, go, input } = open();
  expect(screen.getByText("Stanza Living Bilbao House")).toBeVisible();
  expect(screen.getByText(/114 m by road/)).toHaveTextContent("32 m on foot");
  await user.click(button("Short ride"));
  expect(routeTo).toHaveBeenCalledWith(60, 5, "Stop");
  expect(screen.getByRole("alert")).toHaveTextContent("No connecting road");
  expect(useAtlas.getState().panel).toBe("Places");
  await user.click(button("19th Main · cafés"));
  expect(routeTo).toHaveBeenCalledWith(497.35, -688.37, "19th Main · cafés");
  await user.click(button("Set destination on map"));
  expect(routeTo).toHaveBeenCalledWith(130, 38, "Map pin");
  await user.click(button("Show whole district"));
  await user.click(button("Set destination on map"));
  expect(routeTo).toHaveBeenCalledWith(0, 0, "Map pin");
  lookup.mockResolvedValueOnce({
    ...page,
    items: [{ ...vault, reason: "Alternate name" }],
  });
  await user.type(input, "urban");
  await settle();
  expect(button(vault.name)).toHaveAccessibleDescription(/Alternate name/);
  routeTo.mockImplementationOnce(() => "");
  await user.click(button(vault.name));
  expect(routeTo).toHaveBeenCalledWith(vault.x, vault.y, vault.name);
  expect(go).not.toHaveBeenCalled();
  expect(useAtlas.getState().panel).toBeNull();
});

it("fits the route and handles slow regional auto requests without duplicate travel", async () => {
  const task = Promise.withResolvers<string | undefined>();
  const routeTo = vi.fn(() => task.promise);
  const regional = { ...vault, x: 13178, y: 9036 };
  useAtlas.setState({
    ride: {
      available: false,
      riding: true,
      vehicle: "auto",
      routeTo,
      enter: vi.fn(),
      exit: vi.fn(),
      brake: vi.fn(),
      release: vi.fn(),
      destination: {
        ...regional,
        arrived: false,
        remaining: 17500,
        offset: 12,
        line: [
          [130, 38],
          [14000, 12000],
          [13178, 9048],
        ],
      },
    },
  });
  const { user, input, go } = open();
  await user.click(button("Show Bengaluru"));
  const map = button("Set destination on map");
  expect(map.querySelector("image")).toBeTruthy();
  await user.click(button("Fit route"));
  const [x, y, w, h] = map
    .querySelector("svg")!
    .getAttribute("viewBox")!
    .split(" ")
    .map(Number);
  expect(x).toBeLessThan(130);
  expect(x + w).toBeGreaterThan(14000);
  expect(y).toBeLessThan(-12000);
  expect(y + h).toBeGreaterThan(-38);
  await user.click(button("Zoom to vehicle"));
  lookup.mockResolvedValueOnce({ ...page, items: [regional] });
  await user.type(input, "urban");
  await settle();
  await user.click(button(vault.name));
  expect(screen.getByText("Planning route…")).toBeVisible();
  await user.click(button(vault.name));
  expect(routeTo).toHaveBeenCalledTimes(1);
  expect(routeTo).toHaveBeenCalledWith(regional.x, regional.y, regional.name);
  await act(async () => task.resolve("No reachable stop"));
  expect(screen.getByRole("alert")).toHaveTextContent("No reachable stop");
  expect(useAtlas.getState().panel).toBe("Places");
  expect(go).not.toHaveBeenCalled();
});

it("keeps regional choices unavailable to local cars and ignores an auto route that ends during planning", async () => {
  const task = Promise.withResolvers<string | undefined>();
  const routeTo = vi.fn(() => task.promise);
  const ride = {
    available: false,
    riding: true,
    vehicle: "car" as const,
    routeTo,
    enter: vi.fn(),
    exit: vi.fn(),
    brake: vi.fn(),
    release: vi.fn(),
  };
  useAtlas.setState({ ride });
  const { user, input } = open();
  lookup.mockResolvedValueOnce({
    ...page,
    items: [{ ...vault, x: 13178, y: 9036 }],
  });
  await user.type(input, "urban");
  await settle();
  expect(button(vault.name)).toBeDisabled();
  act(() => useAtlas.setState({ ride: { ...ride, vehicle: "auto" } }));
  await user.click(button(vault.name));
  act(() => useAtlas.setState({ ride: undefined }));
  await act(async () => task.resolve(undefined));
  expect(screen.getByRole("alert")).toHaveTextContent("Ride ended");
  expect(useAtlas.getState().panel).toBe("Places");
});

it("opens regions independently and preserves the detailed HSR destination", async () => {
  const { user, go, input } = open();
  expect(screen.queryByRole("button", { name: "HSR Layout" })).toBeNull();
  input.focus();
  await user.keyboard("{ArrowDown}{Enter}");
  expect(button("South Bengaluru")).toHaveAttribute("aria-expanded", "true");
  await user.click(button("East Bengaluru"));
  expect(button("Whitefield")).toBeVisible();
  await user.click(button("East Bengaluru"));
  await user.click(button("HSR Layout"));
  expect(go).toHaveBeenCalledWith(-275.44, -139.24, 0, 0, true);
});

it("uses a regional overview instead of the neighbourhood camera", async () => {
  const { user, go } = open();
  const scenic = vi.spyOn(useAtlas.getState().nav!, "scenic");
  await user.click(button("View North Bengaluru"));
  expect(go).not.toHaveBeenCalled();
  expect(scenic).toHaveBeenCalledWith(
    expect.objectContaining({ altitude: 1300, pitch: -85 }),
  );
  expect(button("North Bengaluru")).toHaveAttribute("aria-current", "location");
});

it("finds neighbourhoods and loads local places only on request", async () => {
  lookup.mockResolvedValue(page);
  const { user, input } = open();
  await user.type(input, "white field");
  expect(button("Whitefield")).toBeVisible();
  expect(screen.queryByRole("button", { name: "South Bengaluru" })).toBeNull();
  await user.click(button("Places near Whitefield"));
  await settle();
  expect(lookup).toHaveBeenCalledWith(
    expect.objectContaining({ scope: "nearby", x: 13178.01, y: 9036.34 }),
    expect.anything(),
  );
});

it("keeps Enter on the top search result when a region also matches", async () => {
  lookup.mockResolvedValue(page);
  const { user, input, go } = open();
  await user.type(input, "East Bengaluru");
  await settle();
  expect(button("East Bengaluru")).toBeVisible();
  await user.keyboard("{Enter}");
  expect(go).toHaveBeenCalledWith(vault.x, vault.y, 0, 0, true);
});
it("lands on the regional pin even if its camera is inside HSR", async () => {
  const { user } = open();
  const pin = { ...vault, x: 0, y: 2300 };
  const mode = vi.spyOn(useAtlas.getState().nav!, "mode").mockResolvedValue();
  act(() => useAtlas.setState({ selectedPlace: pin, panel: null }));
  render(<PlaceDetails />);
  await user.click(button("Walk near mapped roads"));
  expect(mode).toHaveBeenCalledWith(true, pin);
});
it("includes the alternate names behind an alias result", async () => {
  lookup.mockResolvedValue({
    items: [{ ...vault, reason: "Alternate name", aliases: ["UrbanVault"] }],
    next: null,
  });
  const { user, input } = open();
  await user.type(input, "urbanvault");
  await settle();
  expect(screen.getByText("Also known as UrbanVault")).toBeVisible();
});
