import type { RtlDevice } from "@jtarrio/webrtlsdr/rtlsdr.js";

// Three-to-one IQ decimation to 336 kHz, then seven-to-one to 48 kHz.
// Each bulk transfer contains 1024 output frames and whole USB packets.
const inputRate = 1_008_000;
const outputRate = 48_000;
const blockSize = 21 * 1024;
const filters = [
  { vendorId: 0x0bda, productId: 0x2832 },
  { vendorId: 0x0bda, productId: 0x2838 },
];

export function createFmHardware(
  context: AudioContext,
  output: AudioNode,
  status: (state: "loading" | "playing") => void,
  error: (message: string) => void,
) {
  let stopped = false;
  let frequency = 0;
  let revision = 0;
  let device: USBDevice | undefined;
  let tuner: RtlDevice | undefined;
  let watchdog: number | undefined;
  const queued = new Set<AudioBufferSourceNode>();
  let next = 0;

  function clearAudio() {
    for (const source of queued) {
      source.onended = null;
      source.disconnect();
      source.stop();
    }
    queued.clear();
    next = 0;
  }

  function enqueue(left: Float32Array, right: Float32Array) {
    const now = context.currentTime;
    if (next > now + 0.2 || queued.size >= 12) return;
    const buffer = context.createBuffer(2, left.length, outputRate);
    buffer.getChannelData(0).set(left);
    buffer.getChannelData(1).set(right);
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(output);
    source.onended = () => {
      source.disconnect();
      queued.delete(source);
    };
    if (next <= now) next = now + 0.08;
    source.start(next);
    queued.add(source);
    next += left.length / outputRate;
  }

  function dispose() {
    if (stopped) return;
    stopped = true;
    window.clearTimeout(watchdog);
    clearAudio();
    // The driver normally releases the interface and closes USB. Fall back to
    // closing the handle directly on partial initialisation or disconnection.
    const close = () => device?.close().catch(() => {});
    if (tuner) void tuner.close().catch(close);
    else void close();
  }

  function fail(message: string) {
    if (stopped) return;
    dispose();
    error(message);
  }

  function watch() {
    window.clearTimeout(watchdog);
    watchdog = window.setTimeout(
      () =>
        fail(
          "FM receiver stopped responding. Reconnect the RTL-SDR and try again.",
        ),
      10000,
    );
  }

  async function receive(
    rtl: RtlDevice,
    channel: number,
    decode: (raw: ArrayBuffer) => { left: Float32Array; right: Float32Array },
  ) {
    // Keep three reads in flight to tolerate render-frame jitter. Drain
    // previous transfers before resetting USB for the next frequency.
    const read = () => rtl.readSamples(blockSize).catch(() => null);
    const pending = [read(), read(), read()];
    let started = false;
    while (!stopped && revision === channel) {
      const block = await pending.shift();
      if (stopped || channel !== revision) break;
      if (!block || block.data.byteLength !== 2 * blockSize)
        return fail(
          "FM signal input lost. Reconnect the RTL-SDR and try again.",
        );
      pending.push(read());
      // The driver clears USB endpoint stalls and returns a zero-filled block.
      // Let the watchdog expire if the stream never recovers.
      if (
        context.state !== "running" ||
        !new Uint8Array(block.data).some(Boolean)
      )
        continue;
      const { left, right } = decode(block.data);
      enqueue(left, right);
      watch();
      if (!started) {
        started = true;
        status("playing");
      }
    }
    if (!stopped) await Promise.all(pending);
  }

  async function connect() {
    let selected: USBDevice;
    try {
      // Request while the click still has transient activation. Never enumerate
      // previously granted devices or open one automatically after a pause.
      selected = await navigator.usb.requestDevice({ filters });
    } catch {
      return fail(
        "No FM receiver selected. Allow USB access to a compatible RTL-SDR.",
      );
    }
    if (stopped) return;
    watch();
    const [{ RTL2832U }, { U8ToFloat32 }, { DemodWBFM }] = await Promise.all([
      import("@jtarrio/webrtlsdr/rtlsdr.js"),
      import("@jtarrio/signals/dsp/converters.js"),
      import("@jtarrio/signals/demod/demod-wbfm.js"),
    ]);
    if (stopped) return;
    if (selected.opened) return fail("This FM receiver is already in use.");
    await selected.open();
    if (stopped) return selected.close();
    device = selected;
    if (!device.configuration) await device.selectConfiguration(1);
    if (stopped) return;
    tuner = await RTL2832U.open(device);
    if (stopped) return;
    const rate = await tuner.setSampleRate(inputRate);
    const converter = new U8ToFloat32(blockSize);
    while (!stopped) {
      const channel = revision;
      const target = frequency;
      const actual = await tuner.setCenterFrequency(target);
      if (stopped || revision !== channel) continue;
      await tuner.resetBuffer();
      if (stopped || revision !== channel) continue;
      const decoder = new DemodWBFM(rate, outputRate, {
        scheme: "WBFM",
        stereo: true,
      });
      await receive(tuner, channel, (raw) => {
        const [i, q] = converter.convert(raw);
        return decoder.demodulate(i, q, target - actual);
      });
    }
  }

  function tune(khz: number) {
    if (stopped) return;
    if (!Number.isInteger(khz) || khz < 87500 || khz > 108000)
      return fail("Choose a frequency from 87.5 to 108 MHz.");
    if (frequency === khz * 1000) return;
    frequency = khz * 1000;
    clearAudio();
    status("loading");
    if (++revision > 1) return;
    if (!navigator.usb?.requestDevice || window.isSecureContext === false)
      return fail(
        "FM requires a WebUSB browser on HTTPS or localhost and an RTL-SDR receiver.",
      );
    if (navigator.userActivation?.isActive === false)
      return fail("Press play to connect your FM receiver.");
    void context
      .resume()
      .catch(() => fail("FM audio interrupted. Press play to reconnect."));
    void connect().catch(() =>
      fail(
        "Cannot start FM. Check the RTL-SDR connection and close other radio apps.",
      ),
    );
  }
  return { tune, dispose };
}
