// Injected in the disposable agent-browser tab before the first user gesture.
// Observe real decoder clocks and final gain nodes, without recording audio.
(() => {
  performance.setResourceTimingBufferSize(4000);
  const elements = [];
  const outputs = [];
  const connect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (...args) {
    const result = connect.apply(this, args);
    if (this instanceof GainNode && args[0] === this.context.destination) {
      const meter = this.context.createAnalyser();
      connect.call(this, meter);
      outputs.push({ node: new WeakRef(this), meter });
    }
    return result;
  };
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function (...args) {
    if (this.dataset.atlasRadio) elements.push(new WeakRef(this));
    return play.apply(this, args);
  };
  window.seekNearEnd = () => {
    const current = elements.at(-1)?.deref();
    if (!current || !Number.isFinite(current.duration))
      throw Error("Expected a seekable track");
    current.currentTime = current.duration - 2;
  };
  const data = new Float32Array(2048);
  window.audioSample = () => {
    const media = elements.map((x) => x.deref()).filter(Boolean);
    const current = media.at(-1);
    return {
      status: document.querySelector("[data-playback]")?.dataset.playback,
      count: media.filter((m) => !m.paused).length,
      created: elements.length,
      retained: media.length,
      time: current?.currentTime,
      asset: current?.currentSrc.startsWith(location.origin + "/radio/")
        ? new URL(current.currentSrc).pathname
        : undefined,
      heapMiB:
        Math.round((performance.memory.usedJSHeapSize / 1048576) * 10) / 10,
      outputs: outputs.map(({ node, meter }) => {
        meter.getFloatTimeDomainData(data);
        return {
          gain: node.deref()?.gain.value,
          rms: Math.sqrt(
            data.reduce((total, v) => total + v * v, 0) / data.length,
          ),
        };
      }),
    };
  };
  return performance
    .getEntriesByType("resource")
    .filter((r) => r.name.includes("/radio/")).length;
})();
