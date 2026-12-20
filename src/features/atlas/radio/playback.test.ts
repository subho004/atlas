import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createPlayback, type AudioMix } from "./playback";
import { spatialLevel } from "./spatial";

const parameter = () => ({ value: 0, setTargetAtTime: vi.fn() });
class Node {
  gain = parameter();
  frequency = parameter();
  Q = parameter();
  pan = parameter();
  connect(node: Node) {
    return node;
  }
  disconnect = vi.fn();
  start = vi.fn();
  stop = vi.fn();
}
const contexts: Context[] = [];
class Context {
  state: AudioContextState = "suspended";
  currentTime = 0;
  sampleRate = 48000;
  onstatechange?: () => void;
  destination = new Node();
  elements: HTMLAudioElement[] = [];
  levels: Node[] = [];
  buffers: Node[] = [];
  stereo = new Node();
  filters: Node[] = [];
  constructor() {
    contexts.push(this);
  }
  resume = vi.fn(async () => {
    this.state = "running";
  });
  suspend = vi.fn(async () => {
    this.state = "suspended";
  });
  close = vi.fn(async () => {
    this.state = "closed";
  });
  createGain() {
    const gain = new Node();
    this.levels.push(gain);
    return gain;
  }
  createStereoPanner() {
    return this.stereo;
  }
  createBiquadFilter() {
    const filter = new Node();
    this.filters.push(filter);
    return filter;
  }
  createMediaElementSource(audio: HTMLAudioElement) {
    this.elements.push(audio);
    return new Node();
  }
  createBufferSource() {
    const source = new Node();
    this.buffers.push(source);
    return source;
  }
  createBuffer(_channels: number, length: number) {
    return { getChannelData: () => new Float32Array(length) };
  }
}

const first = { url: "/radio/a.mp3", live: false };
const second = { url: "https://radio.example/stream", live: true };
const mix: AudioMix = {
  volume: 0.6,
  muted: false,
  distance: 0,
  cabin: false,
  pan: 0,
  ambient: 0.25,
  wind: 0.3,
  rain: false,
};
const status = vi.fn(),
  ambientError = vi.fn();
let playback: ReturnType<typeof createPlayback>;
beforeEach(() => {
  vi.useFakeTimers();
  contexts.length = 0;
  status.mockClear();
  ambientError.mockClear();
  vi.stubGlobal("AudioContext", Context);
  const media = HTMLMediaElement.prototype;
  vi.spyOn(media, "pause").mockImplementation(() => {});
  vi.spyOn(media, "load").mockImplementation(() => {});
  vi.spyOn(media, "play").mockResolvedValue();
  playback = createPlayback(status, ambientError);
});
afterEach(() => {
  playback.dispose();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it("allocates nothing before play and restores the local position on resume", async () => {
  playback.mix(mix);
  expect(contexts).toHaveLength(0);
  playback.play(first);
  const ctx = contexts[0];
  const [track] = ctx.elements;
  expect(status).toHaveBeenLastCalledWith("loading");
  expect(track.loop).toBe(true);
  track.dispatchEvent(new Event("playing"));
  await Promise.resolve();
  expect(status).toHaveBeenLastCalledWith("playing");
  track.currentTime = 32;
  playback.pause();
  expect(ctx.state).toBe("suspended");
  expect(track.hasAttribute("src")).toBe(false);
  playback.resume();
  const resumed = ctx.elements[1];
  Object.defineProperty(resumed, "duration", { value: 180 });
  resumed.dispatchEvent(new Event("loadedmetadata"));
  expect(resumed.currentTime).toBe(32);
  playback.stop();
  expect(status).toHaveBeenLastCalledWith("off");
  expect(resumed.hasAttribute("src")).toBe(false);
});

it("retires the previous deck once and ignores late media callbacks", async () => {
  playback.play(first);
  const ctx = contexts[0];
  const track = ctx.elements[0];
  track.dispatchEvent(new Event("playing"));
  await Promise.resolve();
  playback.play(second);
  expect(ctx.elements[1].loop).toBe(false);
  expect(ctx.elements[1].crossOrigin).toBe("anonymous");
  track.dispatchEvent(new Event("waiting"));
  track.dispatchEvent(new Event("error"));
  expect(status).toHaveBeenLastCalledWith("loading");
  expect(track.hasAttribute("src")).toBe(true);
  vi.advanceTimersByTime(150);
  expect(track.hasAttribute("src")).toBe(false);
  ctx.elements[1].dispatchEvent(new Event("playing"));
  playback.stop();
  await Promise.resolve();
  expect(status).toHaveBeenLastCalledWith("off");
  expect(vi.getTimerCount()).toBe(0);
});

it("reports buffering and bounds live retries even when a server hangs", async () => {
  playback.play(second);
  const ctx = contexts[0];
  ctx.elements[0].dispatchEvent(new Event("playing"));
  await Promise.resolve();
  vi.advanceTimersByTime(30000);
  expect(status).toHaveBeenLastCalledWith("playing");
  ctx.elements[0].dispatchEvent(new Event("waiting"));
  expect(status).toHaveBeenLastCalledWith("buffering");
  vi.advanceTimersByTime(12000);
  expect(status).toHaveBeenLastCalledWith(
    "buffering",
    expect.stringContaining("Reconnecting"),
  );
  vi.advanceTimersByTime(90000);
  expect(ctx.elements).toHaveLength(3);
  expect(ctx.elements.every((e) => !e.hasAttribute("src"))).toBe(true);
  expect(status).toHaveBeenLastCalledWith(
    "error",
    expect.stringContaining("Stream"),
  );
  expect(vi.getTimerCount()).toBe(0);
});

it("cancels reconnect on pause and never retries an unsupported stream", () => {
  playback.play(second);
  const ctx = contexts[0];
  ctx.elements[0].dispatchEvent(new Event("ended"));
  playback.pause();
  vi.advanceTimersByTime(20000);
  expect(ctx.elements).toHaveLength(1);
  playback.resume();
  ctx.elements[1].dispatchEvent(new Event("error"));
  vi.advanceTimersByTime(30000);
  expect(ctx.elements).toHaveLength(2);
  expect(status).toHaveBeenLastCalledWith(
    "error",
    expect.stringContaining("CORS"),
  );
});

it("requires another gesture after play is denied", async () => {
  vi.mocked(HTMLMediaElement.prototype.play).mockRejectedValueOnce(
    new DOMException("Denied", "NotAllowedError"),
  );
  playback.play(first);
  await vi.advanceTimersByTimeAsync(20000);
  expect(status).toHaveBeenLastCalledWith(
    "paused",
    expect.stringContaining("resume"),
  );
  expect(contexts[0].elements).toHaveLength(1);
  playback.resume();
  expect(contexts[0].elements).toHaveLength(2);
});

it("refuses FM without WebUSB and lets the listener switch back", () => {
  vi.stubGlobal("navigator", {});
  playback.fm(91900);
  expect(status).toHaveBeenLastCalledWith(
    "error",
    expect.stringContaining("WebUSB"),
  );
  playback.play(first);
  expect(contexts).toHaveLength(1);
  expect(contexts[0].elements).toHaveLength(1);
});

it("does not announce stale playback while the audio output is unlocking", async () => {
  playback.play(first);
  playback.pause();
  const ctx = contexts[0];
  const unlock = Promise.withResolvers<void>();
  ctx.resume.mockReturnValueOnce(unlock.promise);
  playback.resume();
  const track = ctx.elements[1];
  track.dispatchEvent(new Event("playing"));
  track.dispatchEvent(new Event("waiting"));
  ctx.state = "running";
  unlock.resolve();
  await Promise.resolve();
  expect(status).toHaveBeenLastCalledWith("buffering");
  track.dispatchEvent(new Event("playing"));
  await Promise.resolve();
  expect(status).toHaveBeenLastCalledWith("playing");
});

it("does not schedule new automation on unrelated world updates", () => {
  playback.mix(mix);
  playback.play(first);
  playback.ambience(true);
  const ctx = contexts[0];
  for (let i = 0; i < 600; i++) playback.mix({ ...mix });
  expect(ctx.stereo.pan.setTargetAtTime).toHaveBeenCalledOnce();
  expect(ctx.filters[1].frequency.setTargetAtTime).toHaveBeenCalledOnce();
});

it("attenuates and pans the exterior while cabin sound stays centred", () => {
  playback.mix({ ...mix, cabin: true, distance: 6, pan: -0.7 });
  playback.play(first);
  const { levels, stereo, filters } = contexts[0];
  expect(stereo.pan.setTargetAtTime.mock.lastCall?.[0]).toBe(0);
  expect(levels[0].gain.setTargetAtTime.mock.lastCall?.[0]).toBe(0.6);
  playback.mix({ ...mix, distance: 5, pan: -0.7 });
  expect(stereo.pan.setTargetAtTime.mock.lastCall?.[0]).toBe(-0.7);
  expect(levels[0].gain.setTargetAtTime.mock.lastCall?.[0]).toBe(0.3);
  expect(filters[0].frequency.setTargetAtTime.mock.lastCall?.[0]).toBeLessThan(
    4000,
  );
  expect(spatialLevel(6)).toBeLessThan(spatialLevel(5));
  expect(spatialLevel(42)).toBe(0);
  playback.mix({ ...mix, muted: true });
  expect(levels[0].gain.setTargetAtTime.mock.lastCall?.[0]).toBe(0);
});

it("allows one independent ambient bed and shuts down both paths on interruption", () => {
  playback.play(first);
  playback.ambience(true);
  playback.ambience(true);
  const ctx = contexts[0];
  expect(ctx.buffers).toHaveLength(2);
  playback.mix({ ...mix, rain: true, muted: true });
  expect(ctx.filters[1].frequency.setTargetAtTime.mock.lastCall?.[0]).toBe(
    5200,
  );
  playback.stop();
  expect(ctx.state).toBe("running");
  playback.play(second);
  ctx.state = "interrupted";
  ctx.onstatechange?.();
  expect(status).toHaveBeenLastCalledWith(
    "paused",
    expect.stringContaining("resume"),
  );
  expect(ambientError).toHaveBeenCalledOnce();
  for (const source of ctx.buffers) expect(source.stop).toHaveBeenCalledOnce();
});

it("cleans up rapid tuning, timers and media on disposal", async () => {
  for (let i = 0; i < 60; i++) {
    playback.play(i % 2 ? first : second);
    contexts[0].elements[i].dispatchEvent(new Event("playing"));
    await Promise.resolve();
    expect(
      contexts[0].elements.filter((e) => e.hasAttribute("src")).length,
    ).toBeLessThanOrEqual(2);
  }
  playback.dispose();
  playback.dispose();
  expect(contexts).toHaveLength(1);
  expect(contexts[0].close).toHaveBeenCalledOnce();
  expect(contexts[0].elements.every((e) => !e.hasAttribute("src"))).toBe(true);
  expect(vi.getTimerCount()).toBe(0);
});

it("joins a scheduled score in progress and retires its end callback on retune", () => {
  const next = vi.fn();
  playback.play({ ...first, offset: 18, next });
  const track = contexts[0].elements[0];
  expect(track.loop).toBe(false);
  Object.defineProperty(track, "duration", { value: 96 });
  track.dispatchEvent(new Event("loadedmetadata"));
  expect(track.currentTime).toBe(18);
  track.dispatchEvent(new Event("ended"));
  expect(next).toHaveBeenCalledTimes(1);
  playback.play(second);
  track.dispatchEvent(new Event("ended"));
  expect(next).toHaveBeenCalledTimes(1);
});

it("overlaps playlist tracks only after the incoming deck plays", () => {
  const next = vi.fn(() =>
    playback.play({ ...first, crossfade: true, next: vi.fn() }),
  );
  playback.play({ ...first, crossfade: true, next });
  const ctx = contexts[0];
  const track = ctx.elements[0];
  Object.defineProperty(track, "duration", { value: 120 });
  track.dispatchEvent(new Event("playing"));
  const outgoing = ctx.levels.at(-1)?.gain.setTargetAtTime;
  track.currentTime = 118;
  track.dispatchEvent(new Event("timeupdate"));
  expect(next).not.toHaveBeenCalled();
  track.currentTime = 119;
  track.dispatchEvent(new Event("timeupdate"));
  track.dispatchEvent(new Event("ended"));
  expect(next).toHaveBeenCalledOnce();
  vi.advanceTimersByTime(300);
  expect(outgoing).toHaveBeenLastCalledWith(1, 0, 0.045);
  expect(track.hasAttribute("src")).toBe(true);
  ctx.elements[1].dispatchEvent(new Event("playing"));
  expect(outgoing).toHaveBeenLastCalledWith(0, 0, 0.15);
  expect(ctx.levels.at(-1)?.gain.setTargetAtTime).toHaveBeenLastCalledWith(
    1,
    0,
    0.15,
  );
  vi.advanceTimersByTime(1050);
  expect(track.hasAttribute("src")).toBe(false);
  expect(vi.getTimerCount()).toBe(0);
});

it("falls back to ended and releases both decks if a playlist load fails", () => {
  const next = vi.fn(() =>
    playback.play({ ...first, crossfade: true, next: vi.fn() }),
  );
  playback.play({ ...first, crossfade: true, next });
  const { elements } = contexts[0];
  elements[0].dispatchEvent(new Event("playing"));
  elements[0].dispatchEvent(new Event("ended"));
  expect(next).toHaveBeenCalledOnce();
  elements[1].dispatchEvent(new Event("error"));
  expect(elements.every((e) => !e.hasAttribute("src"))).toBe(true);
  expect(vi.getTimerCount()).toBe(0);
});
