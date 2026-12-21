import { clampEast, clampNorth } from "../coverage";
import type { Matrix4, Scene } from "cesium";
import type { District } from "../data";
import { useAtlas } from "../store";
import type { Library } from "./environment";
import { ground } from "./terrain";

// Only the selected site owns a pin and (where mapped) a roof outline.
export function highlight(
  C: Library,
  scene: Scene,
  frame: Matrix4,
  data: District,
  signal: AbortSignal,
) {
  const pins = new C.PointPrimitiveCollection({ modelMatrix: frame });
  const outlines = new C.PolylineCollection({ modelMatrix: frame });
  scene.primitives.add(pins);
  scene.primitives.add(outlines);
  const amber = C.Color.fromCssColorString("#ffbf3f");
  const unsubscribe = useAtlas.subscribe(
    ({ selectedPlace: place, walk }, old) => {
      if (place === old.selectedPlace && walk === old.walk) return;
      pins.removeAll();
      outlines.removeAll();
      if (!place?.inScene) return;
      const { x, y, building } = place;
      const roof = building
        ? data.buildings.find((b) => b.id === building)
        : undefined;
      const base = ground(data.ground, x, y);
      let top = base;
      if (roof && !walk) {
        top =
          roof.height +
          1 +
          Math.max(...roof.ring.map(([a, b]) => ground(data.ground, a, b)));
        const positions = roof.ring.map(
          ([a, b]) => new C.Cartesian3(a, b, top),
        );
        outlines.add({
          positions: [...positions, positions[0]],
          width: 3,
          material: C.Material.fromType("Color", { color: amber }),
        });
      }
      pins.add({
        position: new C.Cartesian3(x, y, walk ? base + 1.9 : top + 1.6),
        color: amber,
        pixelSize: 13,
        outlineWidth: 3,
        outlineColor: C.Color.BLACK,
        disableDepthTestDistance: Infinity,
      });
    },
  );
  signal.addEventListener(
    "abort",
    () => {
      unsubscribe();
      scene.primitives.remove(pins);
      scene.primitives.remove(outlines);
    },
    { once: true },
  );
}

type Ray = { x: number; y: number; z: number };
type Bounds = [number, number, number, number];
// Ground projection of the viewport, clipped at the horizon and the regional extent.
export function projectedBounds(
  x: number,
  y: number,
  height: number,
  rays: Ray[],
): Bounds | undefined {
  let west = Infinity,
    south = Infinity,
    east = -Infinity,
    north = -Infinity;
  const reach = Math.min(6000, Math.max(350, height * 8));
  for (const ray of rays) {
    const t = ray.z < 0 ? Math.min(reach, Math.max(1, height) / -ray.z) : reach;
    const px = x + ray.x * t,
      py = y + ray.y * t;
    west = Math.min(west, px);
    east = Math.max(east, px);
    south = Math.min(south, py);
    north = Math.max(north, py);
  }
  west = clampEast(west);
  south = clampNorth(south);
  east = clampEast(east);
  north = clampNorth(north);
  if (west < east && south < north) return [west, south, east, north];
}

export function viewport(C: Library, scene: Scene, frame: Matrix4) {
  const inverse = C.Matrix4.inverseTransformation(frame, new C.Matrix4());
  const pixel = new C.Cartesian2();
  const ray = new C.Ray();
  const corners = [
    [0, 0],
    [0, 1],
    [1, 0],
    [1, 1],
    [0.5, 0],
    [0.5, 1],
  ];
  const vectors = corners.map(() => new C.Cartesian3());
  return (x: number, y: number, height: number) => {
    for (const [i, [u, v]] of corners.entries()) {
      pixel.x = u * scene.canvas.clientWidth;
      pixel.y = v * scene.canvas.clientHeight;
      const pick = scene.camera.getPickRay(pixel, ray);
      if (!pick) return;
      C.Matrix4.multiplyByPointAsVector(inverse, pick.direction, vectors[i]);
    }
    return projectedBounds(x, y, height, vectors);
  };
}
