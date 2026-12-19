import type { AudioMix } from "./spatial";

// Generate two independent loops on demand. A moving low tone with broadband
// tyre noise crosses the stereo field, while a separate layer carries gusts
// and rain. No samples, network resources, worklets or per-frame DSP.
function street(context: AudioContext) {
  const rate = 12000;
  const noise = context.createBuffer(2, 11 * rate, rate);
  for (let side = 0; side < 2; side++) {
    const channel = noise.getChannelData(side);
    let soft = 0,
      low = 0,
      phase = 0;
    for (let i = 0; i < channel.length; i++) {
      const t = i / rate;
      const dx = t < 6 ? (t - 3.8) * 1.2 : (8.1 - t) * 1.6;
      const near = 1 / (1 + (dx + (side ? -0.36 : 0.36)) ** 2);
      phase += ((2 * Math.PI) / rate) * (t < 6 ? 92 - dx * 3 : 74 + dx * 4);
      const sample = Math.random() * 2 - 1;
      soft += (sample - soft) * 0.28;
      low += (soft - low) * 0.055;
      const hum = Math.sin(phase) + Math.sin(phase * 2) * 0.28;
      const seam = Math.min(1, i / 180, (channel.length - i - 1) / 180);
      channel[i] =
        seam * (low * 0.62 + soft * 0.08 + near * (hum * 0.055 + soft * 0.33));
    }
  }
  return noise;
}

function gusts(context: AudioContext) {
  const noise = context.createBuffer(1, 7 * 16000, 16000);
  const channel = noise.getChannelData(0);
  for (let i = 0; i < channel.length; i++) {
    const wave = Math.sin((Math.PI * 4 * i) / channel.length);
    channel[i] = (Math.random() * 2 - 1) * (0.6 + 0.32 * wave);
  }
  return noise;
}

export function createCityBed(context: AudioContext) {
  const traffic = context.createGain();
  const air = context.createGain();
  const tone = context.createBiquadFilter();
  tone.type = "lowpass";
  traffic.gain.value = air.gain.value = 0;
  traffic.connect(context.destination);
  tone.connect(air).connect(context.destination);
  const road = context.createBufferSource();
  const sky = context.createBufferSource();
  road.buffer = street(context);
  sky.buffer = gusts(context);
  road.loop = sky.loop = true;
  road.connect(traffic);
  sky.connect(tone);
  road.start();
  sky.start();

  function mix({ ambient, cabin, wind, rain }: AudioMix) {
    const level = ambient * (cabin ? 0.33 : 1);
    const time = context.currentTime;
    traffic.gain.setTargetAtTime(level * 0.85, time, 0.09);
    air.gain.setTargetAtTime(level * (0.11 + wind * 0.44), time, 0.09);
    tone.frequency.setTargetAtTime(rain ? 5200 : 190 + wind * 650, time, 0.16);
  }
  function dispose() {
    road.stop();
    sky.stop();
    for (const node of [road, sky, traffic, tone, air]) node.disconnect();
  }
  return { mix, dispose };
}
