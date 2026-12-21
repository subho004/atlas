import { createCityBed } from "./city-bed";
import { createFmHardware } from "./fm-hardware";
import { createDeck, type PlaybackSource } from "./media";
import { createRadioBus, type AudioMix } from "./spatial";

export type PlaybackStatus =
  "off" | "loading" | "buffering" | "playing" | "paused" | "error";
export type { AudioMix, PlaybackSource };

type Deck = ReturnType<typeof createDeck>;
const retries = [1200, 3000];
const interrupted = "Audio interrupted. Press play to resume.";

export function createPlayback(
  onStatus: (state: PlaybackStatus, message?: string) => void,
  onAmbientError: () => void,
) {
  let context: AudioContext | undefined;
  let radio: ReturnType<typeof createRadioBus> | undefined;
  let city: ReturnType<typeof createCityBed> | undefined;
  let source: PlaybackSource | undefined;
  let tuner: ReturnType<typeof createFmHardware> | undefined;
  let current: Deck | undefined, retiring: Deck | undefined;
  let reconnect: number | undefined,
    timeout: number | undefined,
    bedTimeout: number | undefined,
    tail: number | undefined;
  let retry = 0,
    offset = 0,
    disposed = false,
    audible = false;
  let settings: AudioMix = {
    volume: 0.5,
    muted: false,
    ambient: 0.3,
    distance: 0,
    pan: 0,
    cabin: false,
    wind: 0,
    rain: false,
  };

  function releaseTail() {
    window.clearTimeout(tail);
    retiring?.dispose();
    retiring = undefined;
    tail = undefined;
  }

  function detach(fade = false, overlap = false) {
    tuner?.dispose();
    tuner = undefined;
    window.clearTimeout(reconnect);
    window.clearTimeout(timeout);
    reconnect = timeout = undefined;
    releaseTail();
    if (current && audible && fade) {
      retiring = current;
      retiring.retire();
      if (!overlap) {
        retiring.ramp(0, 0.024);
        tail = window.setTimeout(releaseTail, 150);
      }
    } else current?.dispose();
    current = undefined;
    audible = false;
  }

  function idle() {
    if (
      !city &&
      !current &&
      !tuner &&
      reconnect === undefined &&
      context?.state === "running"
    )
      void context.suspend().catch(() => {});
  }
  function pause(message?: string) {
    if (!current && !tuner && reconnect === undefined) return;
    offset = current && !source?.live ? current.offset() : 0;
    detach();
    idle();
    onStatus("paused", message);
  }
  function stop() {
    if (disposed) return;
    detach();
    source = undefined;
    idle();
    onStatus("off");
  }

  function removeCity() {
    window.clearTimeout(bedTimeout);
    city?.dispose();
    city = undefined;
    idle();
  }

  function audio() {
    if (!context) {
      context = new AudioContext();
      context.onstatechange = () => {
        if (context?.state === "running") idle();
        if (context?.state === "interrupted" || context?.state === "closed") {
          pause(interrupted);
          if (city) {
            removeCity();
            onAmbientError();
          }
        }
      };
    }
    return context;
  }

  function ambience(enabled: boolean) {
    if (disposed) return;
    if (!enabled) return removeCity();
    if (city) return;
    try {
      const engine = audio();
      const bed = (city = createCityBed(engine));
      bed.mix(settings);
      function blocked() {
        if (city === bed) {
          removeCity();
          onAmbientError();
        }
      }
      bedTimeout = window.setTimeout(blocked, 12000);
      void engine.resume().then(() => {
        if (city === bed) window.clearTimeout(bedTimeout);
      }, blocked);
    } catch {
      removeCity();
      onAmbientError();
    }
  }

  function mix(next: AudioMix) {
    const prior = settings;
    settings = next;
    if (
      (current || retiring || tuner) &&
      (prior.volume !== next.volume ||
        prior.muted !== next.muted ||
        prior.cabin !== next.cabin ||
        prior.distance !== next.distance ||
        prior.pan !== next.pan)
    )
      radio?.mix(next);
    if (
      city &&
      (prior.ambient !== next.ambient ||
        prior.cabin !== next.cabin ||
        prior.rain !== next.rain ||
        prior.wind !== next.wind)
    )
      city.mix(next);
  }

  function failed(retryable: boolean) {
    detach();
    if (source?.live && retryable && retry < retries.length) {
      reconnect = window.setTimeout(begin, retries[retry++]);
      onStatus("buffering", "Connection lost. Reconnecting…");
      return;
    }
    idle();
    onStatus(
      "error",
      source?.live
        ? "Stream unavailable. Check the URL, format, CORS access and connection."
        : "Unable to play this recording. Check the file and format.",
    );
  }

  function begin() {
    reconnect = undefined;
    if (disposed || !source) return;
    onStatus("loading");
    try {
      const engine = audio();
      radio ??= createRadioBus(engine);
      radio.mix(settings);
      let streaming = false;
      function watch() {
        timeout ??= window.setTimeout(() => {
          if (engine.state === "running") failed(true);
          else pause(interrupted);
        }, 12000);
      }
      function confirm() {
        if (
          audible ||
          !streaming ||
          current !== deck ||
          engine.state !== "running"
        )
          return;
        window.clearTimeout(timeout);
        timeout = undefined;
        // Hold the outgoing mix until the new stream has actually started.
        if (retiring && tail === undefined) {
          retiring.ramp(0, 0.15);
          deck.ramp(1, 0.15);
          tail = window.setTimeout(releaseTail, 1050);
        } else deck.ramp(1, 0.045);
        audible = true;
        onStatus("playing");
      }
      const deck: Deck = createDeck(engine, radio.input, {
        playing: () => {
          streaming = true;
          confirm();
        },
        waiting: () => {
          streaming = audible = false;
          watch();
          onStatus("buffering");
        },
        interrupted: () => pause(interrupted),
        failed,
      });
      current = deck;
      void engine.resume().then(confirm, () => {
        if (current === deck) pause(interrupted);
      });
      watch();
      deck.start(source, offset);
    } catch {
      detach();
      idle();
      onStatus("error", "This browser could not start audio.");
    }
  }

  function play(next: PlaybackSource) {
    if (disposed) return;
    detach(true, !!source?.crossfade && !!next.crossfade);
    source = next;
    offset = next.offset ?? 0;
    retry = 0;
    begin();
  }
  function fm(khz: number) {
    if (disposed) return;
    if (tuner) return tuner.tune(khz);
    detach();
    source = undefined;
    function error(message: string) {
      detach();
      idle();
      onStatus("error", message);
    }
    try {
      const engine = audio();
      radio ??= createRadioBus(engine);
      radio.mix(settings);
      tuner = createFmHardware(engine, radio.input, onStatus, error);
      tuner.tune(khz);
    } catch {
      error("This browser could not start FM audio.");
    }
  }
  function resume() {
    if (disposed || !source || current || reconnect !== undefined) return;
    retry = 0;
    begin();
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    detach();
    source = undefined;
    window.clearTimeout(bedTimeout);
    city?.dispose();
    city = undefined;
    radio?.dispose();
    radio = undefined;
    if (context) {
      context.onstatechange = null;
      void context.close().catch(() => {});
      context = undefined;
    }
  }
  return {
    play,
    fm,
    resume,
    pause: () => pause(),
    stop,
    mix,
    ambience,
    dispose,
  };
}
