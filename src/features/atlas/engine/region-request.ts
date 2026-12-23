import { asset } from "@/lib/assets";
import { cellKey, inCoverage, inDistrict } from "../coverage";

// Fetch the selected cell before leaving the current camera. Cesium still owns
// the GPU resources and decides which adjoining details are needed.
export function destinationLoader() {
  let pending: AbortController | undefined;
  function cancel() {
    pending?.abort();
    pending = undefined;
  }
  async function prepare(x: number, y: number, signal: AbortSignal) {
    cancel();
    if (!inCoverage(x, y)) throw new RangeError("Outside the release");
    if (inDistrict(x, y)) return;
    const controller = (pending = new AbortController());
    const combined = AbortSignal.any([
      controller.signal,
      signal,
      AbortSignal.timeout(20000),
    ]);
    try {
      const url = asset("/atlas/regions/") + cellKey(x, y);
      const response = await fetch(url + ".glb", { signal: combined });
      if (!response.ok) throw Error("Regional terrain unavailable");
      const bytes = await response.arrayBuffer();
      combined.throwIfAborted();
      if (
        bytes.byteLength < 20 ||
        new DataView(bytes).getUint32(0, true) !== 0x46546c67
      )
        throw Error("Invalid terrain tile");
    } finally {
      if (pending === controller) pending = undefined;
    }
  }
  return { prepare, cancel };
}
