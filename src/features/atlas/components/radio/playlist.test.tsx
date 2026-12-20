import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { createReceiver } from "../../radio/receiver";
import { channels } from "../../radio/catalogue";
import { StationDirectory } from "./station-directory";
import { Playlist } from "./playlist";

it("groups tracks by station while preserving filtered tracks and station favourites", async () => {
  const user = userEvent.setup();
  const first = channels[0];
  const second = { ...first, id: "second", title: "Another recording" };
  const radio = {
    ...createReceiver(),
    select: vi.fn(),
    favourite: vi.fn(),
    track: vi.fn(),
  };
  const state = {
    ...radio.snapshot(),
    current: second,
    stations: [first, second],
    favourites: [first.id],
  };
  render(
    <>
      <Playlist state={state} radio={radio} />
      <StationDirectory state={state} radio={radio} />
    </>,
  );
  const station = screen.getByRole("button", {
    name: "Tune to " + first.station,
  });
  expect(station).toHaveAttribute("aria-current", "true");
  await user.click(screen.getByRole("button", { name: "Favourites only" }));
  await user.type(screen.getByRole("searchbox"), "Another recording");
  expect(station).toHaveTextContent(second.title);
  await user.click(station);
  expect(radio.select).toHaveBeenCalledWith(second);
  const heart = screen.getByRole("button", {
    name: "Favourite " + first.station,
  });
  expect(heart).toHaveAttribute("aria-pressed", "true");
  await user.click(heart);
  expect(radio.favourite).toHaveBeenCalledWith(first.id);
  await user.click(screen.getByRole("button", { name: "Next track" }));
  expect(radio.track).toHaveBeenLastCalledWith(1);
  await user.click(screen.getByRole("button", { name: "Previous track" }));
  expect(radio.track).toHaveBeenLastCalledWith(-1);
});
