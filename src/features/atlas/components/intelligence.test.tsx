import { render, screen } from "@testing-library/react";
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
