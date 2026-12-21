import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it } from "vitest";
import { createNavigation } from "../engine/navigation";
import { count, intel, useIntel } from "../intelligence";
import { useAtlas, patch } from "../store";
import { useMissions } from "../missions/engine";
import { IntelligenceNotebook } from "./intelligence-notebook";

const grid = {
  land: new Uint8Array(count * 6),
  map: new Uint8Array(count * 8),
  cover: new Uint8Array(count),
  population: new Uint16Array(count).fill(3000),
};
const key = "atlas.field-notes.v1";
const probe = { x: 13178.01, y: 9036.34 };
const button = (name: string) => screen.getByRole("button", { name });
afterEach(() => {
  useAtlas.getState().nav?.destroy();
  useAtlas.setState(useAtlas.getInitialState(), true);
  useIntel.setState(useIntel.getInitialState(), true);
  useMissions.setState(useMissions.getInitialState(), true);
  localStorage.removeItem(key);
});

it("revisits Whitefield on the saved layer, compares vintages and leaves the clock and active mission alone", async () => {
  const user = userEvent.setup();
  const nav = createNavigation(document.createElement("canvas"), {
    ground: Array.from({ length: 129 }, () => Array<number>(129).fill(0)),
    roads: [
      {
        line: [
          [-12, 0],
          [12, 0],
        ],
      },
    ],
    buildings: [],
    water: [],
    trunks: [],
  });
  patch({
    nav,
    altitude: 480,
    heading: 0,
    now: Date.parse("2026-12-20T08:34:00+05:30"),
  });
  intel({ active: true, grid, layer: 9, probe });
  const ui = render(<IntelligenceNotebook grid={grid} />);
  await user.click(button("Save observation"));
  expect(screen.getByText(/Nearest marker · Whitefield/)).toBeVisible();
  expect(screen.getByText(/2026-12-20 08:34 IST/)).toBeVisible();
  expect(screen.queryByText(/release changed/)).toBeNull();
  ui.unmount();
  const later = Date.parse("2027-01-20T21:20:00+05:30");
  patch({ now: later, walk: true });
  intel({ layer: 0, probe: undefined, minimum: 3 });
  localStorage.setItem(
    key,
    (localStorage.getItem(key) ?? "").replace("2020", "2019"),
  );
  render(
    <IntelligenceNotebook
      grid={{ ...grid, population: new Uint16Array(count) }}
    />,
  );
  expect(screen.getByText("Source or release changed")).toBeVisible();
  expect(button("Export reading")).toBeDisabled();
  expect(screen.getByText(/Saved · 30,000 people/)).toBeVisible();
  expect(screen.getByText(/Current map · 0 people/)).toBeVisible();
  expect(button("Revisit")).toBeDisabled();
  act(() => {
    patch({ walk: false });
    useMissions.setState({ active: "test" });
  });
  expect(button("Revisit")).toBeDisabled();
  act(() => useMissions.setState({ active: undefined }));
  await user.click(button("Revisit"));
  expect(useIntel.getState()).toMatchObject({ layer: 9, minimum: 1, probe });
  for (let i = 0; i < 52; i++) nav.update(0.1);
  const end = nav.update(0.1);
  expect(end.x).toBeCloseTo(probe.x);
  expect(end.y).toBeCloseTo(probe.y - 480 / Math.tan((74 * Math.PI) / 180));
  expect(useAtlas.getState().now).toBe(later);
  await user.click(button("Remove"));
  expect(screen.queryByLabelText("Saved observation")).toBeNull();
  expect(localStorage.getItem(key)).toBe("[]");
});

it("keeps damaged data untouched and does not offer to overwrite it", () => {
  localStorage.setItem(key, "corrupt");
  intel({ active: true, grid, layer: 0, probe });
  render(<IntelligenceNotebook grid={grid} />);
  expect(screen.getByRole("alert")).toHaveTextContent("Notebook unavailable");
  expect(screen.queryByRole("button", { name: "Save observation" })).toBeNull();
  expect(localStorage.getItem(key)).toBe("corrupt");
});

it("distinguishes notes for different layers and removes only the selected record", async () => {
  const user = userEvent.setup();
  patch({ altitude: 60, now: Date.parse("2026-12-20T08:34:00+05:30") });
  intel({ active: true, grid, layer: 9, probe });
  render(<IntelligenceNotebook grid={grid} />);
  await user.click(button("Save observation"));
  await user.click(button("Save observation"));
  expect(screen.getByRole("alert")).toHaveTextContent("once per cell");
  act(() => intel({ layer: 8 }));
  await user.click(button("Save observation"));
  expect(screen.getByText(/Saved · 0 %/)).toBeVisible();
  await user.selectOptions(screen.getByLabelText("Saved observation"), "1");
  expect(screen.getByText(/Saved · 30,000 people/)).toBeVisible();
  await user.click(button("Remove"));
  expect(screen.getByText(/Saved · 0 %/)).toBeVisible();
  expect(screen.getAllByRole("option")).toHaveLength(1);
});
