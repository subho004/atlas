import { inCoverage, inDistrict } from "../coverage";
import { survey } from "../missions/geo-survey";
import { emit } from "../missions/events";
import type { Matrix4, Scene } from "cesium";
import type { District } from "../data";
import { findPlaces } from "../search/client";
import { patch, useAtlas } from "../store";
import type { Library } from "./environment";

export function buildingAt(data: District, x: number, y: number) {
  return data.buildings.find(({ ring }) => {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [a, b] = ring[i],
        [c, d] = ring[j];
      if (b > y !== d > y && x < a + ((y - b) * (c - a)) / (d - b))
        inside = !inside;
    }
    return inside;
  });
}
export function picking(
  C: Library,
  scene: Scene,
  frame: Matrix4,
  data: District & { trunks?: number[][] },
  signal: AbortSignal,
  inspect?: (x: number, y: number) => boolean,
) {
  const inverse = C.Matrix4.inverseTransformation(frame, new C.Matrix4());
  let startX = 0,
    startY = 0;
  let pending: AbortController | undefined;
  const cancel = () => {
    pending?.abort();
    pending = undefined;
  };
  const unsubscribe = useAtlas.subscribe((state, old) => {
    if (state.walk || state.panel || state.selectedPlace !== old.selectedPlace)
      cancel();
  });
  signal.addEventListener(
    "abort",
    () => {
      cancel();
      unsubscribe();
    },
    { once: true },
  );
  const canvas = scene.canvas;
  canvas.addEventListener(
    "pointerdown",
    (event) => {
      startX = event.clientX;
      startY = event.clientY;
    },
    { signal },
  );
  canvas.addEventListener(
    "click",
    (event) => {
      if (
        useAtlas.getState().walk ||
        !scene.pickPositionSupported ||
        Math.hypot(event.clientX - startX, event.clientY - startY) > 4
      )
        return;
      const pos = scene.pickPosition(
        new C.Cartesian2(event.offsetX, event.offsetY),
      );
      cancel();
      patch({ selectedPlace: undefined, selection: "" });
      if (!pos) return;
      const local = C.Matrix4.multiplyByPoint(inverse, pos, new C.Cartesian3());
      const { x, y } = local;
      if (!inCoverage(x, y) || inspect?.(x, y)) return;
      const building = inDistrict(x, y) ? buildingAt(data, x, y) : undefined;
      if (building)
        emit("inspect", {
          x: local.x,
          y: local.y,
          amount: building.height,
          tags: survey(building, data.trunks ?? data.trees),
        });
      const label =
        building?.flag === "source"
          ? "source height"
          : building?.flag === "levels"
            ? "from floor count"
            : "estimated height";
      patch({
        selection: building ? `Building · ${building.height} m · ${label}` : "",
      });
      pending = new AbortController();
      const controller = pending;
      void findPlaces(
        {
          q: "",
          x,
          y,
          ...(building ? { building: building.id } : { scope: "nearby" }),
          limit: 3,
        },
        controller.signal,
      )
        .then(({ items }) => {
          if (controller.signal.aborted) return;
          pending = undefined;
          const site = items.find((p) => p.id === building?.id) ?? items[0];
          if (site?.inScene && (building || site.distance <= 24)) {
            patch({ selectedPlace: site });
            if (!building) emit("inspect");
          }
        })
        .catch(() => {
          if (!controller.signal.aborted && !building)
            patch({ selection: "Place details unavailable." });
        });
    },
    { signal },
  );
}
