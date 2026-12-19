export type PlaybackSource = {
  url: string;
  live: boolean;
  offset?: number;
  next?: () => void;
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

  function start({ url, live, next }: PlaybackSource, offset: number) {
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
    media.addEventListener(
      "playing",
      () => {
        fader.gain.setTargetAtTime(1, context.currentTime, 0.045);
        signals.playing();
      },
      options,
    );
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
    media.addEventListener(
      "ended",
      next ?? (() => signals.failed(true)),
      options,
    );
    media.src = url;
    void media.play().catch((error: unknown) => {
      if (signal.aborted) return;
      if (error instanceof DOMException && error.name === "NotAllowedError")
        signals.interrupted();
      else signals.failed(media.error?.code === 2);
    });
  }

  function fade() {
    controller.abort();
    fader.gain.setTargetAtTime(0, context.currentTime, 0.024);
  }
  function dispose() {
    controller.abort();
    media.pause();
    media.removeAttribute("src");
    media.load();
    node.disconnect();
    fader.disconnect();
  }
  return { start, fade, dispose, offset: () => media.currentTime };
}
