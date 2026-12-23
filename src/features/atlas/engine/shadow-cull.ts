import type { Cesium3DTileset, Scene } from "cesium";

// Room above the tallest loaded tile for cranes, birds and rooftop fixtures.
const HEADROOM = 60;

/**
 * Counts the near shadow cascades whose depth range ends before the camera's
 * view can reach anything, as when flying well above the city. Casters drawn
 * into those cascades shade no pixel.
 */
export function emptyCascades(
  fars: number[],
  clearance: number,
  pitch: number,
  halfFovY: number,
) {
  if (!(clearance > 0)) return 0;
  const tilt = (pitch * Math.PI) / 180;
  // How fast the steepest ray on screen loses height per metre of depth.
  const drop = Math.cos(tilt) * Math.tan(halfFovY) - Math.sin(tilt);
  const nearest = drop > 0 ? clearance / drop : Infinity;
  const count = fars.findIndex((far) => !(far < nearest));
  return count < 0 ? fars.length : count;
}

// Private Cesium 1.148 state; shadow-cull.cesium.test.ts watches for changes.
type Commands = unknown[];
type Internals = {
  _passes?: { commandList: Commands }[];
  _cascadeSplits?: { x: number; y: number; z: number; w: number }[];
};
type Tiles = {
  _selectedTiles?: {
    _header: { boundingVolume: { box?: number[] } };
  }[];
};

function ceiling(tilesets: Cesium3DTileset[]) {
  let top = -Infinity;
  for (const tileset of tilesets)
    for (const tile of (tileset as unknown as Tiles)._selectedTiles ?? []) {
      const box = tile._header.boundingVolume.box;
      // An unknown shape could be any height, so cull nothing.
      if (!box) return Infinity;
      top = Math.max(top, box[2] + Math.abs(box[11]));
    }
  return top === -Infinity ? Infinity : top + HEADROOM;
}

/** Stops casters being drawn into shadow cascades that cannot be seen. */
export function shadowCull(scene: Scene, tilesets: Cesium3DTileset[]) {
  const shadows = scene.shadowMap as unknown as Internals;
  let view = { height: -Infinity, pitch: 0, halfFovY: 0 },
    skipped: number | undefined;
  // Decided at the first caster: by then Cesium has this frame's splits and
  // tile selection, which do not exist yet when the frame is set up.
  function decide() {
    const far = shadows._cascadeSplits?.[1];
    if (!far) return 0;
    return emptyCascades(
      // The last cascade always keeps its casters.
      [far.x, far.y, far.z],
      view.height - ceiling(tilesets),
      view.pitch,
      view.halfFovY,
    );
  }
  shadows._passes?.forEach(({ commandList }, cascade) => {
    commandList.push = (...commands) =>
      cascade < (skipped ??= decide())
        ? commandList.length
        : Array.prototype.push.apply(commandList, commands);
  });
  /** A height of -Infinity keeps every caster. */
  return (height: number, pitch: number, halfFovY: number) => {
    view = { height, pitch, halfFovY };
    skipped = undefined;
  };
}
