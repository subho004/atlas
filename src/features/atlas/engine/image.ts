import type { Resource } from "cesium";

/**
 * Makes a custom shader texture decode off the main thread instead of inside
 * the frame that uploads it. Material uniforms cannot take this: Cesium caches
 * and clones them, which drops the override and breaks on a second mount.
 */
export function offThread(resource: Resource) {
  const load = resource.fetchImage.bind(resource);
  // WebGL cannot flip an ImageBitmap on upload, so it is decoded flipped.
  resource.fetchImage = (options) =>
    load({ ...options, preferImageBitmap: true, flipY: true });
  return resource;
}
