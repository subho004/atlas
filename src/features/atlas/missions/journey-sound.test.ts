import { expect, it } from "vitest";
import { createReceiver } from "../radio/receiver";
import { channels } from "../radio/catalogue";
import { radioChange } from "./sound";
import { subscribe } from "./events";
it("waits for audible originals when retuning and separates city and station levels", () => {
  const initial = createReceiver().snapshot();
  const stations = channels.filter(
    (c) => c.provider === "original" && c.kind === "track",
  );
  const first = {
    ...initial,
    stations,
    current: stations[0],
    status: "playing" as const,
  };
  const loading = {
    ...first,
    current: stations[1],
    status: "loading" as const,
  };
  const second = { ...loading, status: "playing" as const };
  const events: string[] = [];
  const stop = subscribe((e) => {
    if (e.event === "mix" && e.value) events.push(e.value);
  });
  try {
    radioChange(first, initial);
    radioChange(loading, first);
    expect(events).toEqual([]);
    radioChange(second, loading);
    radioChange({ ...second, volume: 0.2 }, second);
    radioChange({ ...second, ambient: 0.1 }, second);
    radioChange({ ...second, ambient: 0.1, cityOn: true }, second);
    const muted = { ...second, muted: true };
    radioChange(muted, second);
    radioChange(second, muted);
    radioChange({ ...second, favourites: [stations[0].id] }, second);
    expect(events).toEqual([
      "switch",
      "volume",
      "ambient",
      "mute",
      "unmute",
      "favourite",
    ]);
  } finally {
    stop();
    radioChange(initial, second);
  }
});
