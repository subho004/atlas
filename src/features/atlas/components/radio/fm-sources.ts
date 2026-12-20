import { nextFrequency } from "../../radio/fm-guide";
import { liveStation } from "../../radio/fm-programme";
import { active, type RadioState, type Receiver } from "../../radio/receiver";

export function sourceLabel({ current: item, onDial }: RadioState) {
  if (!item) return;
  switch (item.provider) {
    case "original":
      return "Atlas original";
    case "station":
      return "Live station";
    case "fm":
      return "USB receiver";
    case "custom":
      return "My stream";
    case "file":
      return "Local file";
    default:
      return onDial ? "Recording" : "Catalogue";
  }
}

// A personal mapping takes priority over the reviewed feed on the actual dial.
// Never advertise the underlying station while the user's URL overrides it.
export function fmSources(state: RadioState) {
  const { market, khz, mapped } = state.dial;
  const connected = state.current?.provider === "fm" && active(state.status);
  const all = [
    ...new Set([...Object.keys(market.stations).map(Number), ...mapped]),
  ].sort((a, b) => a - b);
  function source(f: number) {
    if (connected) return "USB";
    if (mapped.includes(f)) return "My stream";
    return liveStation(state.stations, market, f, state.checkedAt)
      ? "Live"
      : "Atlas music";
  }
  const broadcasts = all.filter(
    (f) =>
      source(f) === "Live" &&
      !(
        f === khz &&
        state.onDial &&
        state.status === "error" &&
        state.current?.provider === "station"
      ),
  );
  return { all, broadcasts, source, connected };
}

export function broadcastControls(radio: Receiver) {
  const { broadcasts } = fmSources(radio.snapshot());
  const paused = !active(radio.snapshot().status);
  return {
    empty: !broadcasts.length,
    disabled: paused && !broadcasts.includes(radio.snapshot().dial.khz),
    toggle() {
      const state = radio.snapshot();
      if (active(state.status)) radio.toggle();
      else if (fmSources(state).broadcasts.includes(state.dial.khz))
        radio.dial.tune();
    },
    step(direction: number) {
      const state = radio.snapshot();
      const stations = fmSources(state).broadcasts;
      if (stations.length)
        radio.dial.tune(nextFrequency(state.dial.khz, direction, stations));
    },
  };
}
