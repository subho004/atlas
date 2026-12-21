import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, it, expect, vi } from "vitest";
import type { PlaybackStatus } from "../../radio/playback";
import { patch } from "../../store";
import { Radio } from "./radio";
import { channels } from "../../radio/catalogue";

const play = vi.hoisted(() => vi.fn());
vi.mock("../../radio/playback", () => ({
  createPlayback: (change: (s: PlaybackStatus) => void) => ({
    play: (url: unknown) => {
      play(url);
      change("playing");
    },
    mix: vi.fn(),
    ambience: vi.fn(),
    dispose: vi.fn(),
    resume: () => change("playing"),
    pause: () => change("paused"),
    stop: () => change("off"),
  }),
}));
const button = (name: string) => screen.getByRole("button", { name });
beforeEach(() => {
  play.mockClear();
  localStorage.clear();
  patch({ status: "", panel: null, hidden: false });
});
afterEach(() => {
  patch({
    status: "Loading HSR Layout",
    radioTab: "Stations",
    radioOpen: false,
  });
  localStorage.clear();
});

it("tunes an attributed recording without autoplay and can switch while minimized", async () => {
  const user = userEvent.setup();
  render(<Radio />);
  await user.click(button("Radio"));
  expect(play).not.toHaveBeenCalled();
  await user.click(button("Tune to Open Window"));
  expect(
    screen.getByRole("link", { name: /Easy Lemon · Kevin MacLeod/ }),
  ).toHaveAttribute("href", expect.stringContaining("USUAN1200076"));
  expect(screen.getByRole("link", { name: "CC BY 4.0" })).toHaveAttribute(
    "href",
    "https://creativecommons.org/licenses/by/4.0/",
  );
  await user.click(button("Minimize radio"));
  expect(screen.queryByRole("region", { name: "Atlas Radio" })).toBeNull();
  await user.keyboard("]");
  const names = [...new Set(channels.map((track) => track.station))];
  expect(button("Radio")).toHaveTextContent(
    names[(names.indexOf("Open Window") + 1) % names.length],
  );
  expect(play).toHaveBeenCalledTimes(2);
  await user.keyboard("k");
  expect(button("Play radio")).toBeEnabled();
  await user.keyboard("i");
  await user.click(button("City ambience"));
  await user.click(button("Turn off radio"));
  expect(button("City ambience")).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByText("Radio off")).toBeVisible();
});
it("combines search and favourites, keeps typing separate from gameplay", async () => {
  const user = userEvent.setup();
  render(<Radio />);
  await user.keyboard("i");
  await user.click(button("Favourites only"));
  expect(screen.getByText(/No matching favourites/)).toBeVisible();
  await user.click(button("Show all"));
  await user.click(button("Favourite Terrace Jazz"));
  await user.click(button("Favourites only"));
  expect(button("Tune to Terrace Jazz")).toBeEnabled();
  expect(
    screen.queryByRole("button", { name: "Tune to Canopy FM" }),
  ).toBeNull();
  await user.type(screen.getByRole("searchbox"), "india keyboard-unmatched");
  expect(screen.getByText(/No matching favourites/)).toBeVisible();
  expect(play).not.toHaveBeenCalled();
  await user.keyboard("{Escape}");
  expect(button("Radio")).toBeVisible();
});
it("explains unverified sources, blocks invalid URLs and forgets personal streams", async () => {
  const user = userEvent.setup();
  render(<Radio />);
  await user.click(button("Radio"));
  await user.click(button("Personal"));
  expect(screen.getByText(/responsible for having permission/)).toBeVisible();
  const field = screen.getByRole("textbox", { name: "Direct HTTPS stream" });
  await user.type(field, "http://localhost/song.mp3");
  await user.click(button("Play stream"));
  expect(screen.getByRole("alert")).toHaveTextContent("HTTPS");
  expect(play).not.toHaveBeenCalled();
  await user.clear(field);
  await user.type(field, "https://radio.example.org/music.mp3");
  await user.click(button("Play stream"));
  expect(field).toHaveValue("");
  expect(screen.getByText(/Personal stream/)).toBeVisible();
  await user.click(button("Turn off radio"));
  expect(screen.queryByText(/Personal stream/)).toBeNull();
});

it("plays Atlas music on tuning and keeps location changes silent", async () => {
  const user = userEvent.setup();
  render(<Radio />);
  await user.click(button("Radio"));
  await user.click(button("FM"));
  expect(
    screen.getByRole("link", { name: "Listen on Indigo" }),
  ).toHaveAttribute("href", "https://www.indigomusic.com/listen");
  expect(play).not.toHaveBeenCalled();
  expect(screen.getByText(/No approved live feeds/)).toBeVisible();
  await user.click(button("Next FM frequency"));
  expect(play).toHaveBeenCalledTimes(1);
  expect(play).toHaveBeenCalledWith(
    expect.objectContaining({
      live: false,
      url: expect.stringMatching(/^\/radio\//),
    }),
  );
  const dial = screen.getByRole("slider", { name: "FM frequency" });
  expect(dial).toHaveValue("92700");
  await user.selectOptions(
    screen.getByRole("combobox", { name: "FM city" }),
    "Chennai",
  );
  expect(button("93.5 Suryan FM")).toBeEnabled();
  await user.click(button("Use map"));
  expect(button("93.5 Red FM")).toBeEnabled();
  expect(play).toHaveBeenCalledTimes(1);
  await user.click(button("93.5 Red FM"));
  await user.click(button("Pause radio"));
  await user.click(button("Play frequency"));
  expect(play).toHaveBeenCalledTimes(3);
  await user.click(button("Minimize radio"));
  await user.keyboard("]");
  await user.click(button("Radio"));
  expect(screen.getByRole("slider", { name: "FM frequency" })).toHaveValue(
    "95000",
  );
});

it("can pause regular playback from the FM guide before tuning", async () => {
  const user = userEvent.setup();
  render(<Radio />);
  await user.click(button("Radio"));
  await user.click(button("Play radio"));
  await user.click(button("FM"));
  await user.keyboard("k");
  expect(screen.getByText("paused")).toBeVisible();
  expect(play).toHaveBeenCalledTimes(1);
  await user.keyboard("k");
  expect(play).toHaveBeenCalledTimes(2);
});
it("filters out guide-only stations and never silently plays an original from the filtered dial", async () => {
  const user = userEvent.setup();
  render(<Radio />);
  await user.click(button("Radio"));
  await user.click(button("FM"));
  await user.click(button("Playable broadcasts only"));
  expect(screen.getByText(/No playable broadcasts/)).toBeVisible();
  expect(screen.queryByRole("button", { name: "93.5 Red FM" })).toBeNull();
  expect(button("Next FM frequency")).toBeDisabled();
  expect(button("Play frequency")).toBeDisabled();
  await user.keyboard("]k");
  expect(play).not.toHaveBeenCalled();
  await user.click(button("Playable broadcasts only"));
  await user.click(button("93.5 Red FM"));
  await user.click(button("Minimize radio"));
  expect(button("Radio")).toHaveTextContent("Atlas original");
  expect(button("Radio")).toHaveAccessibleDescription(/Atlas original/);
  expect(play).toHaveBeenCalledTimes(1);
});
it("does not relabel a personal mapping as a playable station", async () => {
  const user = userEvent.setup();
  render(<Radio />);
  await user.click(button("Radio"));
  await user.click(button("FM"));
  await user.click(screen.getByText(/Map my stream/));
  await user.type(
    screen.getByRole("textbox", { name: "FM stream URL" }),
    "https://example.org/music.mp3",
  );
  await user.click(button("Map & play"));
  await user.click(button("Playable broadcasts only"));
  expect(screen.getByText(/No playable broadcasts/)).toBeVisible();
  await user.click(button("Minimize radio"));
  expect(button("Radio")).toHaveTextContent("My stream");
  expect(button("Next station")).toBeDisabled();
  await user.keyboard("]k");
  expect(button("Play radio")).toBeDisabled();
  expect(play).toHaveBeenCalledTimes(1);
});

it("can replay a recent track, shuffle and opt in to music during camera shots", async () => {
  const user = userEvent.setup();
  render(<Radio />);
  await user.click(button("Radio"));
  await user.click(button("Tune to Open Window"));
  await user.click(button("Shuffle tracks"));
  expect(button("Shuffle tracks")).toHaveAttribute("aria-pressed", "true");
  await user.click(screen.getByLabelText("Music during camera replays"));
  expect(screen.getByLabelText("Music during camera replays")).toBeChecked();
  await user.click(button("Tune to Canopy FM"));
  await user.click(button("Recently played"));
  await user.click(
    screen.getByRole("button", { name: /Easy Lemon on Open Window/ }),
  );
  expect(screen.getByRole("link", { name: /Easy Lemon/ })).toBeVisible();
  await user.click(button("Station playlist"));
  expect(
    screen.getByRole("heading", { name: "Open Window playlist" }),
  ).toBeVisible();
});
