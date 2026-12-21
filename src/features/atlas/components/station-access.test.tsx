import { readFileSync } from "node:fs";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { StationAccess } from "./station-access";

afterEach(() => vi.unstubAllGlobals());

it("distinguishes mapped gates from verified routes before and after gate selection", async () => {
  const user = userEvent.setup();
  const data = readFileSync("public/atlas/metro-stations.json", "utf8");
  vi.stubGlobal("fetch", async () => new Response(data));
  const { rerender } = render(<StationAccess placeId="metro-BIET" />);
  await user.click(await screen.findByText(/3 mapped entrances/));
  expect(screen.getByText(/No verified walking route/)).toBeVisible();
  for (const [name, source] of [
    ["Entrance A", "node/12319830846"],
    ["Unlabelled entrance", "node/12319830847"],
    ["Entrance B", "node/12322821294"],
  ] as const) {
    expect(
      screen.getByRole("button", { name: "Madavara · " + name }),
    ).toHaveAttribute("data-place-id", source);
    rerender(<StationAccess placeId={source} />);
    expect(screen.getByText(/No verified walking route/)).toBeVisible();
    expect(screen.getByRole("link", { name: /OpenStreetMap/ })).toHaveAttribute(
      "href",
      "https://www.openstreetmap.org/" + source,
    );
    rerender(<StationAccess placeId="metro-BIET" />);
    await user.click(screen.getByText(/3 mapped entrances/));
  }
  rerender(<StationAccess placeId="metro-JIDL" />);
  await user.click(screen.getByText(/No mapped entrances/));
  expect(screen.getByText(/Station point only/)).toBeVisible();
  expect(screen.queryByRole("button")).toBeNull();
  rerender(<StationAccess placeId="elsewhere" />);
  expect(screen.queryByText(/No verified walking route/)).toBeNull();
});
