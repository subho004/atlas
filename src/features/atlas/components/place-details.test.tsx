import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { it, expect, afterEach } from "vitest";
import { useAtlas } from "../store";
import { PlaceDetails } from "./place-details";
import { coordinates } from "../data";

afterEach(() => useAtlas.setState(useAtlas.getInitialState(), true));
it("keeps the selected place through camera movement and exposes map coverage, metadata and sources", async () => {
  const user = userEvent.setup();
  const place = {
    name: "Urban Vault",
    category: "coworking_space",
    address: "",
    locality: "HSR Layout",
    id: "bb059d73-b763-4ea0-9efc-27eeafb3a673",
    sources: ["district"],
    aliases: [],
    x: -67.52,
    y: -651.05,
    distance: 655,
    score: 10,
    inScene: false,
    reason: "exact",
  };
  useAtlas.setState({ selectedPlace: place });
  render(<PlaceDetails />);
  act(() => useAtlas.setState({ x: -600, y: 760 }));
  expect(screen.getByRole("heading", { name: place.name })).toBeVisible();
  expect(screen.getByText("Coworking Space")).toBeVisible();
  expect(screen.getByText("HSR Layout")).toBeVisible();
  expect(screen.getByText(/Outside 3D coverage/)).toBeVisible();
  const [lat, lon] = coordinates(place.x, place.y);
  expect(screen.getByRole("link", { name: "OpenStreetMap" })).toHaveAttribute(
    "href",
    `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=18/${lat}/${lon}`,
  );
  await user.click(screen.getByText("Details & sources"));
  expect(screen.getByText(place.id)).toBeVisible();
  expect(screen.getByText("district")).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Dismiss place" }));
  expect(
    screen.queryByRole("heading", { name: place.name }),
  ).not.toBeInTheDocument();
});
