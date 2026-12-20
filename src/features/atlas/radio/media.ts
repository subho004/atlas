export type PlaybackSource = {
  url: string;
  live: boolean;
  offset?: number;
  next?: () => void;
  crossfade?: boolean;
};
type Signals = {
  playing: () => void;
  waiting: () => void;
  interrupted: () => void;
  failed: (retryable: boolean) => void;
};

// Each deck owns the one Web Audio source allowed for this element. Retiring
// it detaches all callbacks immediately, even while its final samples fade.
export function createDeck(
  context: AudioContext,
  output: AudioNode,
  signals: Signals,
) {
  const media = new Audio();
  media.dataset.atlasRadio = "true";
  media.crossOrigin = "anonymous";
  media.preload = "none";
  const node = context.createMediaElementSource(media);
  const fader = context.createGain();
  fader.gain.value = 0;
  node.connect(fader).connect(output);
  const controller = new AbortController();
  const { signal } = controller;
  const options = { signal };

  function start(
    { url, live, next, crossfade }: PlaybackSource,
    offset: number,
  ) {
    media.loop = !live && !next;
    if (!live && offset > 0) {
      media.addEventListener(
        "loadedmetadata",
        () => {
          if (media.duration > offset) media.currentTime = offset;
        },
        { once: true, signal },
      );
    }
    media.addEventListener("playing", signals.playing, options);
    media.addEventListener("waiting", signals.waiting, options);
    media.addEventListener(
      "stalled",
      () => {
        if (media.readyState < 3) signals.waiting();
      },
      options,
    );
    media.addEventListener(
      "pause",
      () => {
        if (media.paused && !media.ended && !media.error) signals.interrupted();
      },
      options,
    );
    media.addEventListener(
      "error",
      () => signals.failed(media.error?.code === 2),
      options,
    );
    if (next && crossfade && !live) {
      let advanced = false;
      function advance() {
        if (advanced) return;
        advanced = true;
        next?.();
      }
      media.addEventListener(
        "timeupdate",
        () => {
          if (
            media.currentTime > 0 &&
            media.duration - media.currentTime <= 1.5
          )
            advance();
        },
        options,
      );
      media.addEventListener("ended", advance, options);
    } else {
      media.addEventListener(
        "ended",
        next ?? (() => signals.failed(true)),
        options,
      );
    }
    media.src = url;
    void media.play().catch((error: unknown) => {
      if (signal.aborted) return;
      if (error instanceof DOMException && error.name === "NotAllowedError")
        signals.interrupted();
      else signals.failed(media.error?.code === 2);
    });
  }

  function ramp(level: 0 | 1, seconds: number) {
    fader.gain.setTargetAtTime(level, context.currentTime, seconds);
  }
  function dispose() {
    controller.abort();
    media.pause();
    media.removeAttribute("src");
    media.load();
    node.disconnect();
    fader.disconnect();
  }
  return {
    start,
    retire: () => controller.abort(),
    ramp,
    dispose,
    offset: () => media.currentTime,
  };
}
