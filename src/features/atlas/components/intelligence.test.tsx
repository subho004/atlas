import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, it, expect } from "vitest";
import { Intelligence } from "./intelligence";
import { useIntel, intel, count } from "../intelligence";
afterEach(() => useIntel.setState(useIntel.getInitialState(), true));
it("keeps comparisons when folded, restricts sparse filters and releases data on exit", async () => {
  const user = userEvent.setup();
  intel({
    active: true,
    grid: {
      land: new Uint8Array(count * 6),
      map: new Uint8Array(count * 8),
      cover: new Uint8Array(count),
      population: new Uint16Array(count),
    },
  });
  render(<Intelligence />);
  await user.selectOptions(
    screen.getByLabelText("Neighbourhood 2"),
    "Yelahanka",
  );
  await user.selectOptions(screen.getByLabelText("Minimum colour band"), "3");
  await user.selectOptions(
    screen.getByLabelText("Map layer"),
    "Metro stations",
  );
  expect(screen.queryByLabelText("Minimum colour band")).toBeNull();
  expect(useIntel.getState().minimum).toBe(1);
  const fold = screen.getByRole("button", { name: "City Intelligence" });
  await user.click(fold);
  await user.click(fold);
  expect(screen.getByLabelText("Neighbourhood 2")).toHaveValue("Yelahanka");
  await user.click(screen.getByRole("button", { name: "Explore" }));
  expect(useIntel.getState().grid).toBeUndefined();
  expect(useIntel.getState().active).toBe(false);
});

it("keeps the dated estimate separate from simulated traffic and explains uncoloured samples", async () => {
  const user = userEvent.setup();
  const grid = {
    land: new Uint8Array(count * 6),
    map: new Uint8Array(count * 8),
    cover: new Uint8Array(count),
    population: new Uint16Array(count),
  };
  grid.population[0] = 65535;
  grid.population[2] = 12;
  intel({
    active: true,
    grid,
    layer: 9,
    minimum: 2,
    probe: { x: -32768, y: -24576 },
  });
  render(<Intelligence />);
  const source = screen.getByLabelText("Map data source");
  expect(source).toHaveTextContent("Population density · people/km²");
  expect(source).toHaveTextContent(
    "WorldPop / CIESIN · 22 Jun 2020 · estimate",
  );
  await user.click(screen.getByRole("checkbox", { name: "Simulated traffic" }));
  expect(source).toHaveTextContent("Traffic · simulated");
  const inspection = screen.getByRole("region", {
    name: "Location inspection",
  });
  expect(inspection).toHaveTextContent("No coverage");
  expect(inspection).not.toHaveTextContent("0 people");
  act(() => intel({ probe: { x: -32640, y: -24576 } }));
  expect(inspection).toHaveTextContent("0 people/km²");
  expect(inspection).not.toHaveTextContent("Hidden by band filter");
  act(() => intel({ probe: { x: -32512, y: -24576 } }));
  expect(inspection).toHaveTextContent("120 people/km²");
  expect(inspection).toHaveTextContent("Hidden by band filter");
  await user.selectOptions(screen.getByLabelText("Minimum colour band"), "1");
  expect(inspection).not.toHaveTextContent("Hidden by band filter");
  await user.selectOptions(screen.getByLabelText("Map layer"), "8");
  expect(source).toHaveTextContent("ESA WorldCover · 2021 · estimate");
  expect(source).not.toHaveTextContent("2020");
});
