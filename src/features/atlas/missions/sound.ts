import { authorised, personal, channels } from "../radio/catalogue";
import type { RadioState } from "../radio/receiver";
import { emit } from "./events";

let listening = false;
let lastTrack: string | undefined;
export function audible() {
  return listening;
}
export function radioChange(state: RadioState, previous: RadioState) {
  const item = state.current;
  const approved =
    item &&
    !personal(item) &&
    item.provider === "original" &&
    authorised(item, Date.now());
  const playing =
    !!approved &&
    state.status === "playing" &&
    !state.muted &&
    state.volume > 0;
  if (playing && !listening) emit("radio");
  if (playing) {
    if (lastTrack && lastTrack !== item.id) emit("mix", { value: "switch" });
    lastTrack = item.id;
    if (state.volume !== previous.volume) emit("mix", { value: "volume" });
    if (previous.muted) emit("mix", { value: "unmute" });
  }
  if (!approved || state.status === "off" || state.status === "error")
    lastTrack = undefined;
  if (listening && state.muted && !previous.muted && approved)
    emit("mix", { value: "mute" });
  if (
    state.cityOn &&
    !state.cityError &&
    state.ambient > 0 &&
    previous.ambient !== state.ambient
  )
    emit("mix", { value: "ambient" });
  if (
    state.favourites.some(
      (id) =>
        !previous.favourites.includes(id) &&
        state.stations.some(
          (c) =>
            c.id === id &&
            c.provider === "original" &&
            authorised(c, Date.now()),
        ),
    )
  )
    emit("mix", { value: "favourite" });
  listening = playing;
  if (
    approved &&
    state.status === "error" &&
    state.favourites.some(
      (id) =>
        !previous.favourites.includes(id) &&
        channels.some((c) => c.id === id && c.provider === "original"),
    )
  )
    emit("radioFallback");
}
