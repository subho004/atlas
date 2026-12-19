export type AudioMix = {
  volume: number;
  muted: boolean;
  ambient: number;
  distance: number;
  pan: number;
  cabin: boolean;
  wind: number;
  rain: boolean;
};

// Distances are metres from the car. Zero represents a personal receiver.
export function spatialLevel(distance: number) {
  if (distance <= 0) return 1;
  if (distance >= 42) return 0;
  const fade = Math.min(1, (42 - distance) / 12);
  return fade / (1 + (distance / 5) ** 2);
}

export function createRadioBus(context: AudioContext) {
  const filter = context.createBiquadFilter();
  filter.type = "lowpass";
  filter.Q.value = -3;
  const stereo = context.createStereoPanner();
  const gain = context.createGain();
  gain.gain.value = 0;
  filter.connect(stereo).connect(gain).connect(context.destination);

  function mix({ distance, pan, cabin, muted, volume }: AudioMix) {
    const time = context.currentTime;
    const level = cabin ? 1 : spatialLevel(distance);
    const outside = !cabin && distance > 0;
    const cutoff = outside ? 600 + 4250 * level : cabin ? 14500 : 20000;
    filter.frequency.setTargetAtTime(
      Math.min(cutoff, context.sampleRate * 0.48),
      time,
      0.06,
    );
    stereo.pan.setTargetAtTime(outside ? pan : 0, time, 0.06);
    gain.gain.setTargetAtTime(
      muted ? 0 : volume * level,
      time,
      muted ? 0.005 : 0.035,
    );
  }
  function dispose() {
    filter.disconnect();
    stereo.disconnect();
    gain.disconnect();
  }
  return { input: filter, mix, dispose };
}
