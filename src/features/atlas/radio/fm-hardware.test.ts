import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createPlayback } from "./playback";

// Only USB, the RTL driver and the Web Audio boundary are mocked. The
// converter, WBFM demodulator and WASM filters are the production modules.
const openTuner = vi.hoisted(() => vi.fn());
vi.mock("@jtarrio/webrtlsdr/rtlsdr.js", () => ({
  RTL2832U: { open: openTuner },
}));

function receiver() {
  const usb = {
    open: vi.fn(),
    configuration: {},
    close: vi.fn(async () => {}),
  };
  const requestDevice = vi.fn(async () => usb);
  const reads: PromiseWithResolvers<{ data: ArrayBuffer }>[] = [];
  const tuner = {
    setSampleRate: vi.fn(async (rate: number) => rate),
    setCenterFrequency: vi.fn(async (hz: number) => hz),
    resetBuffer: vi.fn(),
    readSamples: vi.fn(() => {
      const block = Promise.withResolvers<{ data: ArrayBuffer }>();
      reads.push(block);
      return block.promise;
    }),
    close: vi.fn(async () => {}),
  };
  openTuner.mockResolvedValue(tuner);
  vi.stubGlobal("navigator", { usb: { requestDevice } });
  return { usb, requestDevice, tuner, reads };
}

function output() {
  const parameter = { setTargetAtTime: vi.fn() };
  const bus = {
    gain: parameter,
    frequency: parameter,
    pan: parameter,
    Q: parameter,
    connect: () => bus,
    disconnect: vi.fn(),
  };
  const source = {
    start: vi.fn(),
    stop: vi.fn(),
    connect: vi.fn(),
    disconnect: vi.fn(),
  };
  const pcm: Float32Array[] = [];
  class AudioOutput {
    state = "running";
    currentTime = 0;
    sampleRate = 48000;
    createGain = () => bus;
    createBiquadFilter = () => bus;
    createStereoPanner = () => bus;
    createMediaElementSource = () => bus;
    createBufferSource = () => source;
    createBuffer(_channels: number, length: number) {
      return {
        getChannelData: (channel: number) =>
          (pcm[channel] = new Float32Array(length)),
      };
    }
    resume = vi.fn(async () => {});
    suspend = vi.fn(async () => {});
    close = vi.fn(async () => {});
  }
  vi.stubGlobal("AudioContext", AudioOutput);
  return { source, bus, pcm };
}

// A test-only 1 kHz sine frequency-modulated onto a zero-IF carrier.
function tone() {
  const bytes = new Uint8Array(21 * 1024 * 2);
  let phase = 0;
  const step = (2 * Math.PI) / 1_008_000;
  for (let i = 0; i < bytes.length / 2; i++) {
    phase += step * 36000 * Math.sin(step * 1000 * i);
    bytes[i * 2] = 127.5 + 110 * Math.cos(phase);
    bytes[i * 2 + 1] = 127.5 + 110 * Math.sin(phase);
  }
  return { data: bytes.buffer };
}

const status = vi.fn();
let playback: ReturnType<typeof createPlayback>;
let hardware: ReturnType<typeof receiver>;
let audio: ReturnType<typeof output>;
beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  hardware = receiver();
  audio = output();
  playback = createPlayback(status, vi.fn());
});
afterEach(() => {
  playback.dispose();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it("refuses invalid frequencies before requesting USB", () => {
  for (const khz of [87499, 108001, NaN, Infinity, 93000.5]) {
    playback.fm(khz);
    expect(status).toHaveBeenLastCalledWith(
      "error",
      expect.stringContaining("87.5"),
    );
  }
  expect(hardware.requestDevice).not.toHaveBeenCalled();
});

it("limits the gesture chooser to supported devices and reports cancellation", async () => {
  hardware.requestDevice.mockRejectedValueOnce(
    new DOMException("Cancelled", "NotFoundError"),
  );
  playback.fm(87500);
  expect(hardware.requestDevice).toHaveBeenCalledWith({
    filters: [
      { vendorId: 0x0bda, productId: 0x2832 },
      { vendorId: 0x0bda, productId: 0x2838 },
    ],
  });
  await Promise.resolve();
  expect(status).toHaveBeenLastCalledWith(
    "error",
    expect.stringContaining("No FM receiver selected"),
  );
  expect(openTuner).not.toHaveBeenCalled();
});

it("ignores a late USB choice after stop and uses one chooser for rapid retuning", async () => {
  playback.fm(108000);
  playback.fm(91900);
  playback.stop();
  await vi.advanceTimersByTimeAsync(0);
  expect(hardware.requestDevice).toHaveBeenCalledOnce();
  expect(hardware.usb.open).not.toHaveBeenCalled();
  expect(status).toHaveBeenLastCalledWith("off");
});

it("demodulates FM to the radio bus and retunes in place without stale audio", async () => {
  const { reads, tuner, requestDevice } = hardware;
  playback.fm(91900);
  await vi.waitFor(() => expect(reads).toHaveLength(3));
  expect(tuner.setCenterFrequency).toHaveBeenCalledWith(91_900_000);
  expect(tuner.readSamples).toHaveBeenCalledWith(21504);
  expect(status).toHaveBeenLastCalledWith("loading");
  reads.shift()?.resolve(tone());
  await vi.advanceTimersByTimeAsync(0);
  expect(status).toHaveBeenLastCalledWith("playing");
  expect(audio.source.connect).toHaveBeenCalledWith(audio.bus);
  expect(audio.pcm[0]).toHaveLength(1024);
  expect(Math.max(...audio.pcm[0])).toBeGreaterThan(0.4);
  const crossings = audio.pcm[0]
    .slice(64)
    .filter((v, i, a) => v > 0 && a[i - 1] <= 0);
  expect(crossings.length).toBe(20);

  playback.fm(93500);
  playback.fm(98300);
  expect(audio.source.stop).toHaveBeenCalledOnce();
  for (const read of reads.splice(0)) read.resolve(tone());
  await vi.advanceTimersByTimeAsync(0);
  expect(audio.source.start).toHaveBeenCalledOnce();
  expect(requestDevice).toHaveBeenCalledOnce();
  expect(tuner.setCenterFrequency).toHaveBeenLastCalledWith(98_300_000);
  expect(tuner.resetBuffer).toHaveBeenCalledTimes(2);
  playback.pause();
  expect(tuner.close).toHaveBeenCalledOnce();
  expect(status).toHaveBeenLastCalledWith("paused", undefined);
  expect(vi.getTimerCount()).toBe(0);
});

it("releases a stalled device and ignores late sample delivery", async () => {
  playback.fm(91900);
  await vi.waitFor(() => expect(hardware.reads).toHaveLength(3));
  await vi.advanceTimersByTimeAsync(10000);
  expect(status).toHaveBeenLastCalledWith(
    "error",
    expect.stringContaining("stopped responding"),
  );
  expect(hardware.tuner.close).toHaveBeenCalledOnce();
  for (const read of hardware.reads) read.resolve(tone());
  await vi.advanceTimersByTimeAsync(0);
  expect(audio.source.start).not.toHaveBeenCalled();
});

it("does not report a driver stall as received audio", async () => {
  playback.fm(91900);
  await vi.waitFor(() => expect(hardware.reads).toHaveLength(3));
  hardware.reads[0].resolve({ data: new ArrayBuffer(21 * 1024 * 2) });
  await vi.advanceTimersByTimeAsync(0);
  expect(audio.source.start).not.toHaveBeenCalled();
  expect(status).toHaveBeenLastCalledWith("loading");
  hardware.reads[1].resolve(tone());
  await vi.advanceTimersByTimeAsync(0);
  expect(status).toHaveBeenLastCalledWith("playing");
});

it("closes the tuner on an ordinary music switch and ignores a late USB failure", async () => {
  vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
  vi.spyOn(HTMLMediaElement.prototype, "load").mockImplementation(() => {});
  playback.fm(91900);
  await vi.waitFor(() => expect(hardware.reads).toHaveLength(3));
  playback.play({ url: "/radio/a.mp3", live: false });
  expect(hardware.tuner.close).toHaveBeenCalledOnce();
  hardware.reads[0].reject(new Error("Disconnected"));
  await vi.advanceTimersByTimeAsync(0);
  expect(status).toHaveBeenLastCalledWith("loading");
});

it("closes the USB handle if tuner initialisation fails", async () => {
  openTuner.mockRejectedValueOnce(new Error("Unsupported tuner"));
  playback.fm(91900);
  await vi.waitFor(() => expect(hardware.usb.close).toHaveBeenCalledOnce());
  expect(status).toHaveBeenLastCalledWith(
    "error",
    expect.stringContaining("Cannot start FM"),
  );
});
