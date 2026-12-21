import { beforeEach, afterEach, vi, it, expect } from "vitest";
import { patch, useAtlas } from "../store";
import { channels } from "./catalogue";
import { createReceiver, position } from "./receiver";
import type { PlaybackStatus } from "./playback";

const hooks = vi.hoisted(() => ({
  play: vi.fn(),
  mix: vi.fn(),
  ambience: vi.fn(),
  dispose: vi.fn(),
}));
vi.mock("./playback", () => ({
  createPlayback: (change: (s: PlaybackStatus) => void) => ({
    ...hooks,
    play: (url: unknown) => {
      hooks.play(url);
      change("playing");
    },
    fm: () => change("error"),
    resume: () => change("playing"),
    pause: () => change("paused"),
    stop: () => change("off"),
  }),
}));
let disconnect: (() => void) | undefined;
const world = useAtlas.getInitialState();
beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  patch({ ...world, walk: true, ride: undefined });
});
afterEach(() => {
  disconnect?.();
  disconnect = undefined;
  vi.useRealTimers();
  vi.unstubAllGlobals();
  patch({ ...world, ride: undefined });
  localStorage.clear();
});
function mount() {
  const radio = createReceiver();
  disconnect = radio.connect();
  return radio;
}
const source = { id: 3, x: 10, y: 0 };
const ride = {
  riding: true,
  available: false,
  source,
  enter: () => {},
  exit: () => {},
  brake: () => {},
  release: vi.fn(() => patch({ ride: undefined })),
};
it("follows the vehicle when audible then releases it at the cutoff", () => {
  const radio = mount();
  patch({ ride });
  radio.toggle();
  patch({ ride: { ...ride, riding: false } });
  expect(hooks.mix).toHaveBeenLastCalledWith(
    expect.objectContaining({ distance: 10, pan: 1 }),
  );
  expect(position({ ...useAtlas.getState(), heading: 180 }).pan).toBeCloseTo(
    -1,
  );
  patch({ x: -34 });
  expect(ride.release).toHaveBeenCalled();
  expect(radio.snapshot().status).toBe("paused");
  radio.toggle();
  expect(hooks.mix).toHaveBeenLastCalledWith(
    expect.objectContaining({ distance: 0, cabin: false }),
  );
});
it("starts fresh playback on foot when the exited car was silent", () => {
  const radio = mount();
  patch({ ride });
  patch({ ride: { ...ride, riding: false } });
  radio.toggle();
  expect(hooks.mix).toHaveBeenLastCalledWith(
    expect.objectContaining({ distance: 0, cabin: false }),
  );
});
it("skips expiring stations in the picker and on next, and retires one mid-play", () => {
  vi.useFakeTimers();
  const item = channels[1];
  const original = item.expiresAt;
  try {
    item.expiresAt = new Date(Date.now() + 1500).toISOString();
    const radio = mount();
    radio.step(1);
    expect(radio.snapshot().current).toBe(item);
    vi.advanceTimersByTime(1500);
    expect(radio.snapshot().status).toBe("error");
    expect(radio.snapshot().stations).not.toContain(item);
    radio.select(channels[0]);
    radio.step(1);
    expect(radio.snapshot().current).toBe(channels[2]);
  } finally {
    item.expiresAt = original;
  }
});
it("never persists personal URLs, audio filenames or blobs and releases files", () => {
  const radio = mount();
  const revokeObjectURL = vi.fn();
  vi.stubGlobal(
    "URL",
    class extends URL {
      static createObjectURL = () => "blob:local";
      static revokeObjectURL = revokeObjectURL;
    },
  );
  radio.custom(new File(["ok"], "private.mp3", { type: "audio/mpeg" }));
  radio.save({ volume: 0.62 });
  expect(localStorage.getItem("atlas.radio.v1")).not.toMatch(/private|blob:/);
  radio.custom("https://radio.example.org/song?token=test");
  expect(revokeObjectURL).toHaveBeenCalledWith("blob:local");
  radio.favourite("terrace");
  expect(localStorage.getItem("atlas.radio.v1")).not.toMatch(
    /radio.example|token/,
  );
  radio.ambience();
  window.dispatchEvent(new Event("pagehide"));
  expect(radio.snapshot()).toMatchObject({ cityOn: false, status: "paused" });
  disconnect?.();
  vi.clearAllMocks();
  expect(mount().snapshot()).toMatchObject({
    volume: 0.62,
    favourites: ["terrace"],
    status: "off",
  });
  expect(hooks.play).not.toHaveBeenCalled();
});
it("returns to approved audio on Next after the USB chooser is cancelled", () => {
  const radio = mount();
  radio.dial.connect();
  expect(radio.snapshot().status).toBe("error");
  radio.step(1);
  expect(radio.snapshot()).toMatchObject({
    current: channels[0],
    status: "playing",
  });
});

it("resolves personal overrides and returns to clocked originals on adjacent frequencies", () => {
  const radio = mount();
  radio.dial.assign("https://example.org/stream");
  radio.dial.tune(92700);
  expect(radio.snapshot().current?.provider).toBe("original");
  radio.step(-1);
  expect(hooks.play).toHaveBeenLastCalledWith({
    url: "https://example.org/stream",
    live: true,
  });
  radio.dial.forget();
  radio.dial.tune();
  expect(radio.snapshot().current?.provider).toBe("original");
});

it("keeps USB opt-in after cancelling the hardware picker", () => {
  const radio = mount();
  radio.dial.connect();
  radio.toggle();
  expect(radio.snapshot()).toMatchObject({
    current: { provider: "original" },
    status: "playing",
  });
});

it("advances within a station, restores the last recording silently and keeps history bounded", () => {
  const radio = mount();
  const first = channels[0];
  const playlist = channels.filter((item) => item.station === first.station);
  expect(playlist.length).toBeGreaterThan(1);
  radio.select(first);
  const source = hooks.play.mock.lastCall?.[0];
  expect(source.crossfade).toBe(true);
  source.next();
  expect(radio.snapshot().current).toBe(playlist[1]);
  radio.track(-1);
  expect(radio.snapshot().current).toBe(first);
  radio.track(1);
  radio.step(1);
  expect(radio.snapshot().current).toBe(channels[1]);
  for (const item of channels.slice(0, 16)) radio.select(item);
  radio.save({ shuffle: true, duringShots: true });
  expect(radio.snapshot().recent).toHaveLength(12);
  const last = radio.snapshot().current;
  disconnect?.();
  hooks.play.mockClear();
  expect(mount().snapshot()).toMatchObject({
    current: last,
    shuffle: true,
    duringShots: true,
    status: "off",
  });
  expect(hooks.play).not.toHaveBeenCalled();
});
