import { animalKey, drawAnimal, frameScale } from "./animal-sprite";
import { animalScale, coat, isAnimal } from "./animals";
import { frameHeight } from "./sprite-painter";
import type { Matrix4, Scene, Billboard } from "cesium";
import type { Library } from "../environment";
import type { Actor } from "./types";
import { cardAspect } from "./pedestrian-sprites";
import { crowdBatch } from "./crowd-batch";
import { vehicleBatch } from "./vehicle-batch";
export function impostors(
  C: Library,
  scene: Scene,
  frame: Matrix4,
  signal: AbortSignal,
) {
  const layer = scene.primitives.add(
    new C.BillboardCollection({ modelMatrix: frame }),
  ) as import("cesium").BillboardCollection;
  const slots: { card: Billboard; key: string }[] = [];
  const position = new C.Cartesian3();
  const light = new C.Color();
  const pedestrians = crowdBatch(C, scene, frame, signal);
  const worldToLocal = C.Matrix4.inverseTransformation(frame, new C.Matrix4());
  const eye = new C.Cartesian3();
  const vehicles = vehicleBatch(C, scene, frame, signal);
  let used = 0,
    started = false;
  function show(a: Actor, drive: boolean, day: number) {
    if (!started) {
      C.Matrix4.multiplyByPoint(worldToLocal, scene.camera.positionWC, eye);
      started = true;
    }
    const brightness = 0.23 + 0.49 * day;
    if (drive) return vehicles.show(a, eye, brightness);
    if (!isAnimal(a.kind)) {
      const dx = a.x - eye.x,
        dy = a.y - eye.y;
      const horizontal = Math.hypot(dx, dy);
      const cosPitch =
        horizontal / Math.max(0.01, Math.hypot(horizontal, eye.z - a.z));
      pedestrians.show(a, Math.atan2(dx, dy), cosPitch, brightness);
      return;
    }
    const index = used++;
    if (!slots[index])
      slots.push({
        card: layer.add({ position: new C.Cartesian3(), sizeInMeters: true }),
        key: "",
      });
    const slot = slots[index],
      card = slot.card;
    light.red = light.green = light.blue = brightness;
    const scale = animalScale(a.kind, a.seed);
    const [r, g, b] = coat(a.kind, a.seed);
    const key = animalKey(
      a.kind,
      a,
      scale,
      Math.atan2(a.x - eye.x, a.y - eye.y),
    );
    const h = frameHeight * frameScale(a.kind) * scale;
    const w = h * cardAspect;
    const z = a.z + h * 0.5;
    light.red *= r;
    light.green *= g;
    light.blue *= b;
    if (slot.key !== key) {
      card.setImage(key, drawAnimal);
      slot.key = key;
    }
    card.show = true;
    card.width = Math.round(w * 100);
    card.height = Math.round(h * 100);
    card.scale = 0.01;
    card.position = C.Cartesian3.fromElements(a.x, a.y, z, position);
    card.color = light;
  }
  function end() {
    for (let i = used; i < slots.length; i++) slots[i].card.show = false;
    used = 0;
    started = false;
    pedestrians.end();
    vehicles.end();
  }
  return { show, end };
}
