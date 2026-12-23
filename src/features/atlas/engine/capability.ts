export type Signals = {
  renderer: string;
  cores?: number;
  memory?: number;
  maxTexture: number;
};

const software = /swiftshader|llvmpipe|softpipe|software|basic render/i;

/**
 * Where Auto quality starts. A weak machine begins low and can still earn its
 * way up, so no single signal decides what a player is allowed to see.
 */
export function startingTier({ renderer, cores, memory, maxTexture }: Signals) {
  if (software.test(renderer) || maxTexture < 8192) return 0;
  return (cores && cores <= 4) || (memory && memory <= 4) ? 0 : 1;
}

export function readSignals(canvas: HTMLCanvasElement): Signals {
  const gl = canvas.getContext("webgl2");
  const info = gl?.getExtension("WEBGL_debug_renderer_info");
  return {
    renderer: info
      ? String(gl?.getParameter(info.UNMASKED_RENDERER_WEBGL))
      : "",
    cores: navigator.hardwareConcurrency,
    memory: (navigator as Navigator & { deviceMemory?: number }).deviceMemory,
    maxTexture: Number(gl?.getParameter(gl.MAX_TEXTURE_SIZE) ?? 16384),
  };
}
