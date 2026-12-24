import type { Shop } from "../shopfronts";
import { observations, inView } from "./observations";
import { birds } from "./birds";
import { streetLight } from "./street-light";
import { cityHorizon, type Streetscape } from "./skyline";
import { quadrupeds } from "./quadrupeds";
import { isAnimal } from "./animals";
import { contacts } from "./contact";
import type { CustomShader, Matrix4, Scene } from "cesium";
import type { Library } from "../environment";
import { ground } from "../terrain";
import { people } from "./people";
import { fleet } from "./fleet";
import { impostors } from "./impostors";
import { interpolate } from "./simulation";
import type { Actor, Frame } from "./types";
import type { Rider } from "./routing";
import { steeringYaw } from "./steering";
import { carriesUmbrella } from "./weather-wear";
import { advanceStride, type Stride } from "./stride";

type Pose = Actor & Stride & { priority: number };

// Use up the detailed slots in the current field of view first, with a margin
// for shoulders, approaching walkers and turns of the camera.
export function priority(distance: number, forward: number, cosine: number) {
  return distance + Math.max(0, distance * cosine - forward - 0.65) * 12;
}
const nearest = (a: Pose, b: Pose) => a.priority - b.priority;

export function roadUserHeight(
  terrain: number,
  motor: boolean,
  crossing: boolean,
  shoulder = false,
) {
  if (shoulder && !motor && !crossing) return terrain + 0.05;
  return terrain + (motor || crossing ? 0.08 : 0.077);
}

export function renderer(
  C: Library,
  scene: Scene,
  frame: Matrix4,
  signal: AbortSignal,
  data: Streetscape,
  shader: CustomShader,
  panels: readonly Shop[],
) {
  const grid = data.ground;
  const light = streetLight(C, frame, shader, panels);
  const shade = contacts(C, shader);
  const floor = (x: number, y: number) => ground(grid, x, y);
  const walkers = people(C, scene, frame, signal, floor, light.illuminate),
    vehicles = fleet(
      C,
      scene,
      frame,
      signal,
      (x, y) => floor(x, y) + 0.08,
      cityHorizon(data),
      light.illuminate,
    ),
    sprites = impostors(C, scene, frame, signal);
  const fauna: Pose[] = [];
  const observe = observations(inView(C, scene, frame));
  let sample = false,
    last = -Infinity;
  const flock = birds(C, scene, frame, signal, data, (p, crow) => {
    if (sample) observe.bird(p, crow);
  });
  const animals = quadrupeds(C, scene, frame, signal, floor);
  const crowd: Pose[] = [],
    cars: Pose[] = [],
    pedestrians: Pose[] = [],
    detailedCars: Pose[] = [];
  const poses = new WeakMap<Rider, Pose>();
  return (
    actors: Rider[],
    alpha: number,
    view: Frame,
    seconds: number,
    day: number,
    flow?: Actor[],
  ) => {
    const now = performance.now();
    sample = now - last >= 500 && view.height < 42 && !document.hidden;
    if (sample) last = now;
    pedestrians.length =
      detailedCars.length =
      fauna.length =
      crowd.length =
      cars.length =
        0;
    const yaw = (view.heading * Math.PI) / 180,
      ux = Math.sin(yaw),
      uy = Math.cos(yaw);
    const lens = scene.camera.frustum;
    const cosine =
      view.walk && lens instanceof C.PerspectiveFrustum && lens.fovy
        ? Math.cos(
            Math.atan(Math.tan(lens.fovy / 2) * (lens.aspectRatio ?? 1)) + 0.08,
          )
        : -1;
    // Walk physics stays at the player's feet. A walker approaching from
    // behind can be directly in front of the third-person camera.
    const eye = view.camera ?? view;
    for (const a of actors) {
      const dx = a.x - eye.x,
        dy = a.y - eye.y;
      const d = Math.hypot(dx, dy);
      if (view.height < 80 && d > 12 && dx * ux + dy * uy < d * 0.42) continue;
      let p = poses.get(a);
      if (!p || p.id !== a.id) {
        p = {
          priority: 0,
          id: a.id,
          group: a.group,
          kind: a.kind,
          seed: a.seed,
          x: 0,
          y: 0,
          z: 0,
          yaw: 0,
          travel: 0,
          speed: a.speed,
          last: -1,
          distance: 0,
          turn: 0,
          pitch: 0,
          braking: false,
        };
        poses.set(a, p);
      }
      p.priority =
        a.id === view.seatedAuto ? -1 : priority(d, dx * ux + dy * uy, cosine);
      const far = view.height > 78 || d > (a.motor ? 100 : 53);
      if (a.seated && far) continue;
      const pose = interpolate(a, alpha);
      if (a.seated) {
        pose.x += 0.21 * Math.sin(a.yaw);
        pose.y -= 0.21 * Math.cos(a.yaw);
      }
      if (a.motor && a.id !== view.seatedAuto)
        pose.yaw = steeringYaw(a, alpha, pose.yaw, p.yaw, seconds - p.last);
      const z = roadUserHeight(
        ground(grid, pose.x, pose.y),
        a.motor,
        a.edge.kind === 2,
        // life_paths.py traces verges 0.62 m outside the road as 1.2 m
        // paths. Other widths follow the mapped road bed in mesh_city.py.
        isAnimal(a.kind) && a.edge.kind === 1 && a.edge.width === 1.2,
      );
      p.x = pose.x;
      p.y = pose.y;
      p.yaw = pose.yaw;
      p.z = a.seated ? ground(grid, a.edge.line[0][0], a.edge.line[0][1]) : z;
      p.seated = a.seated;
      p.winter = view.season === "Winter";
      p.umbrella =
        view.rain && !a.motor && !a.seated && carriesUmbrella(a.seed, a.kind);
      if (sample && a.id !== view.drive?.id) observe.actor(a, p);

      p.braking = a.braking;
      p.attention = a.attention;
      p.talk = a.talk;
      p.rest = a.rest;
      p.checking = a.checking;
      p.hail = a.hail;
      p.stretch = a.stretch;
      p.cameraLift = a.cameraLift;
      p.alert = a.alert;
      // Head and shoulders anticipate the next path without snapping at a node.
      const elapsed = seconds - p.last;
      const gain =
        a.motor || elapsed < 0 || elapsed > 0.25
          ? 1
          : 1 - Math.exp(-elapsed * 7);
      const target = a.motor
        ? a.turn
        : Math.min(0.57, Math.max(-0.57, a.turn)) *
          Math.min(1, 3 / Math.max(1, a.edge.length - a.s));
      p.turn += (target - p.turn) * gain;
      const distance = a.previousTravel + (a.travel - a.previousTravel) * alpha;
      if (a.motor) {
        p.last = seconds;
        p.travel = distance;
        p.speed = a.speed;
      } else advanceStride(p, seconds, a.speed, distance);
      if (far) {
        sprites.show(p, a.motor, day);
      } else (a.motor ? cars : crowd).push(p);
    }
    const cap = view.eco ? 6 : view.compact ? 10 : 20;
    crowd.sort(nearest);
    cars.sort(nearest);
    light.update(view, cars, day, view.rain);
    for (const actor of crowd) {
      if (isAnimal(actor.kind)) fauna.push(actor);
      else if (pedestrians.length < cap) pedestrians.push(actor);
    }
    for (let i = 0; i < Math.min(cap, cars.length); i++)
      detailedCars.push(cars[i]);
    const wild = animals(fauna, seconds, day);
    const near = walkers(pedestrians, seconds, day, view.rain);
    const moving = vehicles(
      detailedCars,
      seconds,
      day,
      view.rain,
      view.seatedAuto,
    );
    for (const a of cars)
      if (!moving.has(a.id) && a.id !== view.seatedAuto)
        sprites.show(a, true, day);
    for (const a of crowd)
      if (!a.seated && !near.has(a.id) && !wild.has(a.id))
        sprites.show(a, false, day);
    if (flow)
      for (const car of flow) {
        car.z = floor(car.x, car.y) + 0.08;
        sprites.show(car, true, day);
      }
    sprites.end();
    shade(cars, crowd, view, animals.steps);
    const count = flock(actors, view, seconds, day);
    if (sample) observe.end();
    return near.size + moving.size + wild.size + count;
  };
}
