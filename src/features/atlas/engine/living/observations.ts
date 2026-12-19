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
  const groups = new Set<number>();
  const seen = new Set<string>();
  function once(
    type:
      | "streetAnimal"
      | "streetPerson"
      | "streetMotor"
      | "animal"
      | "pedestrian"
      | "traffic"
      | "bird"
      | "crossing"
      | "yield",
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
      const k = a.kind;
      if (["electric", "esport", "eauto", "ev", "cityev", "ebus"].includes(k))
        once("streetMotor", "electric");
      if (["electric", "esport", "scooter", "retro", "stepthrough"].includes(k))
        once("streetMotor", "scooter");
      if (["bike", "commuter", "sport", "roadster"].includes(k))
        once("streetMotor", "motorcycle");
      if (
        ["cargo", "carrier", "van", "truck", "minitruck", "pickup"].includes(k)
      )
        once("streetMotor", "freight");
      if (k === "taxi" || k === "cab") once("streetMotor", "taxi");
      if (["hatch", "suv", "sedan", "courier"].includes(k))
        once("streetMotor", k);
      if (a.speed < 0.15) once("streetMotor", "stopped");
      if (a.braking && a.speed > 0.15) once("streetMotor", "braking");
      if (a.speed > 1) {
        once("streetMotor", "moving");
        const d = a.yaw - a.oldYaw;
        if (Math.abs(Math.sin(d)) > 0.02) {
          once("streetMotor", "turning");
          if (isAuto(k)) once("streetMotor", "auto-turn");
        }
      }
      if (a.braking && a.yieldingTo !== undefined) braking.add(a.yieldingTo);
      return;
    }
    const animal = isAnimal(a.kind);
    if (!visible(p, animal ? 0.4 : 1, animal ? 22 : 28)) return;
    if (animal) {
      once("animal", a.kind);
      if ((a.kind === "dog" || a.kind === "cat") && a.speed > 0.3)
        once("streetAnimal", a.kind + "-moving");
      if ((a.alert ?? 0) > 0.4) once("streetAnimal", "alert");
      if ((a.rest ?? 0) > 0.6) once("streetAnimal", "resting");
    } else {
      once("pedestrian", "person");
      if (a.kind === "traditional") once("streetPerson", "kurta");
      if (
        [
          "casual",
          "delivery",
          "office",
          "runner",
          "senior",
          "shopper",
          "student",
        ].includes(a.kind)
      )
        once("streetPerson", a.kind);
      if (a.group) {
        if (groups.has(a.group)) once("streetPerson", "group");
        groups.add(a.group);
      }
      if (a.seated) once("streetPerson", "seated");
      else if (a.speed < 0.15) once("streetPerson", "paused");
      else if (a.speed > 1.6) once("streetPerson", "brisk");
      else once("streetPerson", "walking");
      if ((a.talk ?? 0) > 0.4) once("streetPerson", "talk");
      if ((a.checking ?? 0) > 0.5) once("streetPerson", "checking");
    }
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
    groups.clear();
  }
  return { actor, bird, end };
}
