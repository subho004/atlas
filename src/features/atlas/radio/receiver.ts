import { advance, priorityGain } from "./playlist";
import { useMissions } from "../missions/engine";
import { programme } from "./fm-programme";
import { radioChange } from "../missions/sound";
import { createDial, initialDial, type Dial } from "./fm-dial";
import { z } from "zod";
import {
  authorised,
  channels,
  stationHeads,
  city,
  personal,
  streamUrl,
  type Selection,
  type Approved,
} from "./catalogue";
import { createPlayback, type PlaybackStatus } from "./playback";
import { useAtlas } from "../store";

const key = "atlas.radio.v1";
const level = z.number().min(0).max(1);
const prefsSchema = z.object({
  volume: level,
  ambient: level,
  muted: z.boolean(),
  favourites: z.array(z.string()).max(100),
  last: z.string(),
  recent: z.array(z.string()).max(12).default([]),
  shuffle: z.boolean().default(false),
  duringShots: z.boolean().default(false),
});
type Preferences = z.infer<typeof prefsSchema>;
const defaults: Preferences = {
  volume: 0.45,
  ambient: 0.26,
  muted: false,
  recent: [],
  shuffle: false,
  duringShots: false,
  favourites: [],
  last: channels[0]?.id ?? "",
};
function read() {
  try {
    const result = prefsSchema.safeParse(
      JSON.parse(localStorage.getItem(key) ?? "null"),
    );
    if (result.success) {
      const saved = result.data;
      return {
        ...saved,
        recent: saved.recent.filter((id) =>
          channels.some(
            (t) =>
              t.id === id && t.kind === "track" && authorised(t, Date.now()),
          ),
        ),
        favourites: saved.favourites.filter((id) =>
          channels.some((a) => a.id === id),
        ),
      };
    }
  } catch {
    /* Storage can be unavailable in a private tab. */
  }
  return defaults;
}

type State = Preferences & {
  dial: Dial;
  onDial: boolean;
  stations: Approved[];
  checkedAt: number;
  current?: Selection;
  status: PlaybackStatus;
  message?: string;
  cityOn: boolean;
  cityError: boolean;
};
const initial: State = {
  ...defaults,
  dial: initialDial,
  onDial: false,
  stations: [],
  checkedAt: 0,
  status: "off",
  cityOn: false,
  cityError: false,
};
type World = ReturnType<typeof useAtlas.getState>;

export function position(
  world: Pick<World, "ride" | "heading" | "x" | "y" | "altitude" | "walk">,
) {
  const source = world.ride?.source;
  const cabin = !!world.ride?.riding;
  if (!source || cabin) return { distance: 0, pan: 0, cabin };
  const dx = source.x - world.x,
    dy = source.y - world.y;
  const distance = Math.hypot(dx, dy, world.walk ? 0 : world.altitude);
  const heading = (world.heading * Math.PI) / 180;
  const pan =
    (dx * Math.cos(heading) - dy * Math.sin(heading)) / Math.max(1, distance);
  return { distance, pan, cabin };
}
export const active = (status: PlaybackStatus) =>
  status === "playing" || status === "buffering" || status === "loading";

export function createReceiver() {
  let state = initial;
  const listeners = new Set<() => void>();
  let engine: ReturnType<typeof createPlayback> | undefined;
  let focus: BroadcastChannel | undefined;
  let expiry: number | undefined;
  let attached: number | undefined;
  const dial = createDial(
    () => state.dial,
    (dial) => {
      if (
        state.onDial &&
        state.dial.market !== dial.market &&
        state.current?.provider !== "fm"
      )
        stop();
      patch({ dial });
    },
    () => state.current?.provider === "fm" && active(state.status),
    (item) => tune(item, true),
    playProgramme,
  );
  function playProgramme() {
    const { market, khz } = state.dial;
    const entry = programme(state.stations, market, khz, Date.now());
    if (!entry) return stop();
    tune(entry.item, true, entry.offset);
  }
  function patch(change: Partial<State>) {
    const previous = state;
    state = { ...state, ...change };
    radioChange(state, previous);
    listeners.forEach((fn) => fn());
  }
  function mix(world: World) {
    if (!engine) return;
    const location = position(world);
    const ride = world.ride;
    if (attached !== undefined && (!ride?.source || location.distance >= 42)) {
      attached = undefined;
      if (active(state.status)) engine.pause();
    }
    if (
      ride?.source &&
      !ride.riding &&
      (location.distance >= 42 || !active(state.status))
    ) {
      portable();
      return;
    }
    attached = ride?.source?.id;
    engine.mix({
      ...location,
      volume:
        state.volume *
        priorityGain(
          !!world.nav?.replaying,
          state.duringShots,
          !!window.speechSynthesis?.speaking,
          !!world.ride?.notice ||
            (!!useMissions.getState().notice && !world.panel),
        ),
      muted: state.muted,
      ambient: state.ambient,
      wind: world.wind / 18,
      rain: world.weather === "Rain",
    });
  }
  function save(change: Partial<Preferences>) {
    patch(change);
    mix(useAtlas.getState());
    try {
      localStorage.setItem(key, JSON.stringify(prefsSchema.parse(state)));
    } catch {
      /* Keep tab-local controls available. */
    }
  }
  function releaseFile() {
    if (state.current?.provider === "file")
      URL.revokeObjectURL(state.current.url);
  }
  function away() {
    engine?.pause();
    engine?.ambience(false);
    if (state.cityOn) patch({ cityOn: false });
  }
  function connect() {
    patch(read());
    refresh();
    engine = createPlayback(
      (status, message) => {
        patch({ status, message });
        const a = state.current;
        if (status === "playing" && a && !personal(a) && !state.onDial) {
          save({
            last: a.id,
            ...(a.kind === "track"
              ? {
                  recent: [
                    a.id,
                    ...state.recent.filter((id) => id !== a.id),
                  ].slice(0, 12),
                }
              : {}),
          });
        }
      },
      () => patch({ cityOn: false, cityError: true }),
    );
    mix(useAtlas.getState());
    const unsubscribe = useAtlas.subscribe(mix);
    const unlisten = useMissions.subscribe((next, previous) => {
      if (next.notice !== previous.notice) mix(useAtlas.getState());
    });
    try {
      if (typeof BroadcastChannel !== "undefined") {
        focus = new BroadcastChannel("atlas.audio");
        focus.onmessage = (e) => {
          if (e.data === "play") away();
        };
      }
    } catch {
      /* Cross-tab messaging can be blocked in private contexts. */
    }
    function hide() {
      if (document.hidden) away();
      else refresh();
    }
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", away);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", away);
      unsubscribe();
      unlisten();
      focus?.close();
      focus = undefined;
      window.clearTimeout(expiry);
      engine?.dispose();
      engine = undefined;
      releaseFile();
      dial.clear();
      radioChange(initial, state);
      state = initial;
    };
  }
  function portable() {
    attached = undefined;
    useAtlas.getState().ride?.release();
  }
  function stop() {
    engine?.stop();
    if (state.onDial) patch({ onDial: false });
    releaseFile();
    if (state.current && personal(state.current))
      patch({
        current:
          state.stations.find((a) => a.id === state.last) ?? state.stations[0],
      });
    portable();
  }
  function refresh() {
    window.clearTimeout(expiry);
    const now = Date.now();
    const stations = channels.filter((a) => authorised(a, now));
    const next = Math.min(
      ...stations.map((a) =>
        a.expiresAt ? Date.parse(a.expiresAt) : Infinity,
      ),
    );
    if (Number.isFinite(next))
      expiry = window.setTimeout(refresh, Math.min(next - now, 2_000_000_000));
    const current = state.current;
    patch({ stations, checkedAt: now });
    if (current && (personal(current) || stations.includes(current))) return;
    if (current) stop();
    patch({
      current: stations.find((a) => a.id === state.last) ?? stations[0],
      ...(current
        ? {
            status: "error",
            message: "This permission has expired. Choose another station.",
          }
        : {}),
    });
  }
  function tune(item: Selection, onDial = false, offset = 0) {
    if (
      !personal(item) &&
      (!state.stations.includes(item) || !authorised(item, Date.now()))
    )
      return refresh();
    if (state.current !== item) releaseFile();
    if (position(useAtlas.getState()).distance >= 42) portable();
    patch({ current: item, status: "loading", onDial, message: undefined });

    focus?.postMessage("play");
    if (item.provider === "fm") engine?.fm(item.khz);
    else if (personal(item))
      engine?.play({ url: item.url, live: item.provider === "custom" });
    else if (item.asset)
      engine?.play({
        url: item.asset,
        live: item.kind === "live",
        ...(onDial && item.provider === "original"
          ? { offset, next: playProgramme }
          : !onDial && item.kind === "track"
            ? { crossfade: true, next: () => track(1) }
            : {}),
      });
  }
  function toggle() {
    const item = state.current;
    if (!item) return;
    if (active(state.status)) engine?.pause();
    else if (state.onDial) dial.tune();
    else if (state.status === "paused") {
      if (!personal(item) && !authorised(item, Date.now())) return refresh();
      if (position(useAtlas.getState()).distance >= 42) portable();
      focus?.postMessage("play");
      engine?.resume();
    } else tune(item);
  }
  function track(direction: number) {
    const item = state.current;
    if (!item || personal(item) || item.kind !== "track" || state.onDial)
      return;
    const next = advance(
      state.stations,
      item,
      direction,
      state.shuffle,
      state.recent,
      Date.now(),
    );
    if (next) tune(next);
    else refresh();
  }
  function step(direction: number) {
    if (
      state.onDial &&
      (state.current?.provider !== "fm" || active(state.status))
    )
      return dial.step(direction);
    const channels = stationHeads(
      state.stations.filter((a) => authorised(a, Date.now())),
    );
    if (!channels.length) return refresh();
    const current = state.current;
    const i =
      current && !personal(current)
        ? channels.findIndex((a) => a.station === current.station)
        : -1;
    tune(
      channels[
        i < 0
          ? direction > 0
            ? 0
            : channels.length - 1
          : (i + channels.length + direction) % channels.length
      ],
    );
  }
  function custom(value: string | File) {
    if (typeof value === "string") {
      const url = streamUrl(value);
      if (!url)
        return "Enter a direct, public HTTPS audio URL without login credentials.";
      tune({ provider: "custom", title: new URL(url).hostname, url });
    } else {
      if (
        !value.size ||
        !/^audio\/(mpeg|mp3|mp4|x-m4a|ogg|wav|x-wav|aac|flac|webm|opus)$/i.test(
          value.type,
        )
      )
        return "Choose a non-empty audio file supported by this browser.";
      tune({
        provider: "file",
        title: value.name,
        url: URL.createObjectURL(value),
      });
    }
  }
  function ambience() {
    if (!city || !authorised(city, Date.now())) return;
    const next = !state.cityOn;
    patch({ cityOn: next, cityError: false });
    if (next) focus?.postMessage("play");
    engine?.ambience(next);
  }
  function favourite(id: string) {
    if (!state.stations.some((a) => a.id === id)) return;
    const list = state.favourites;
    save({
      favourites: list.includes(id)
        ? list.filter((s) => s !== id)
        : [...list, id],
    });
  }
  return {
    connect,
    dial,
    stop,
    toggle,
    step,
    track,
    custom,
    ambience,
    portable,
    favourite,
    save,
    select: (item: Approved) => tune(item),
    snapshot: () => state,
    server: () => initial,
    subscribe: (fn: () => void) => {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
  };
}
export type Receiver = ReturnType<typeof createReceiver>;
export type RadioState = State;
