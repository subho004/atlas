import type { Scene, Matrix4 } from "cesium";
import { emit } from "../../missions/events";
import type { Library } from "../environment";
import { isAuto, passengerCars } from "./fleet-style";
import { isAnimal } from "./animals";
import type { Rider } from "./routing";
import type { Actor } from "./types";

type Point = Pick<Actor, "x" | "y" | "z">;

// Coarse visibility, without a synchronous depth readback. Use the actual
// camera, including third-person offset, vertical aim and portrait framing.
export function inView(C: Library, scene: Scene, frame: Matrix4) {
  const local = new C.Cartesian3(),
    world = new C.Cartesian3(),
    pixel = new C.Cartesian2();
  return (p: Point, height: number, range: number) => {
    C.Cartesian3.fromElements(p.x, p.y, p.z + height, local);
    C.Matrix4.multiplyByPoint(frame, local, world);
    if (
      C.Cartesian3.distanceSquared(world, scene.camera.positionWC) >
      range * range
    )
      return false;
    const screen = C.SceneTransforms.worldToWindowCoordinates(
      scene,
      world,
      pixel,
    );
    return (
      !!screen &&
      screen.x >= 0 &&
      screen.y >= 0 &&
      screen.x < scene.canvas.clientWidth &&
      screen.y < scene.canvas.clientHeight
    );
  };
}
function vehicle(a: Rider) {
  if (isAuto(a.kind)) return "auto";
  if (passengerCars.has(a.kind)) return "car";
  if (a.kind === "bus" || a.kind === "ebus" || a.kind === "airport")
    return "bus";
  return a.width < 1 ? "bike" : "other";
}

export function observations(visible: ReturnType<typeof inView>) {
  const crossing = new Map<number, string>();
  const braking = new Set<number>();
  const seen = new Set<string>();
  function once(
    type: "animal" | "pedestrian" | "traffic" | "bird" | "crossing" | "yield",
    value: string,
  ) {
    const key = type + ":" + value;
    if (seen.has(key)) return;
    seen.add(key);
    emit(type, { value });
  }
  function actor(a: Rider, p: Point) {
    if (a.exit) return;
    if (a.motor) {
      if (!visible(p, 1, 42)) return;
      once("traffic", vehicle(a));
      if (a.braking && a.yieldingTo !== undefined) braking.add(a.yieldingTo);
      return;
    }
    const animal = isAnimal(a.kind);
    if (!visible(p, animal ? 0.4 : 1, animal ? 22 : 28)) return;
    if (animal) once("animal", a.kind);
    else once("pedestrian", "person");
    if (a.edge.kind === 2) {
      crossing.set(a.id, animal ? a.kind : "person");
      if (!animal && a.speed > 0.05) once("crossing", "person");
    }
  }
  function bird(p: Point, crow: boolean) {
    if (visible(p, 0.1, 22)) once("bird", crow ? "crow" : "pigeon");
  }
  function end() {
    for (const id of braking) {
      const value = crossing.get(id);
      if (value) once("yield", value);
    }
    crossing.clear();
    braking.clear();
    seen.clear();
  }
  return { actor, bird, end };
}
