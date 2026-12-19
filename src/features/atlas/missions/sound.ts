import { authorised, personal, channels } from "../radio/catalogue";
import type { RadioState } from "../radio/receiver";
import { emit } from "./events";

let listening = false;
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
