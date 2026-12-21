import { emit } from "../../missions/events";
import { walkWindow } from "./walk-window";
import { streetHeading } from "./landing";
import { destinationLoader } from "../region-request";
import type { loadWalkCell } from "./regional-walk";
import { clampEast, clampNorth, inCoverage, inDistrict } from "../../coverage";
import { createResponse, createLook } from "./response";
import { interpolate, wrap, type Pose, type Transition } from "./pose";
import { createWalker } from "./walker";
import { createLift } from "./lift";
import { createRide, type Ride } from "./ride";
import { ground } from "../terrain";
import { createCollision } from "./collision";
import { attachInput } from "./input";
import { indexObstacles, type District, type Point } from "./obstacles";

export type Movement = {
  walkSpeed: number;
  flySpeed: number;
  sprint: number;
  sensitivity: number;
  invertY: boolean;
};
export const defaultMovement: Movement = {
  walkSpeed: 2.2,
  flySpeed: 1,
  sprint: 2.5,
  sensitivity: 1,
  invertY: false,
};

const rad = Math.PI / 180;
const clamp = (v: number, min: number, max: number) =>
  Math.max(min, Math.min(max, v));
const bound = (v: number) => clamp(v, -2046, 2046);
const direction = (heading: number) => ({
  east: Math.sin(heading * rad),
  north: Math.cos(heading * rad),
});
export function createNavigation(
  canvas: HTMLCanvasElement,
  data: District,
  initial?: Pose,
  movingObstacle?: (from: Point, to: Point) => boolean,
  onRide?: (ride: Ride, pose: Pose) => void,
  loadRegion?: typeof loadWalkCell,
) {
  const reduced = window.matchMedia?.(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  const glide = createResponse();
  const rotation = createLook();
  function stop() {
    glide.reset();
    rotation.reset();
    walker.stop();
  }
  const lift = createLift();
  let forwardThrust = 0,
    bank = 0,
    boost = false,
    previousHeading = initial?.heading ?? 0;
  let orbit = 0,
    chase = false;
  let movement = defaultMovement;
  const destination = loadRegion ? destinationLoader() : undefined;
  const home = indexObstacles(data);
  let obstacles = home;
  const windowCells = loadRegion
    ? walkWindow(home, data.ground, loadRegion, () => collision?.destroy())
    : undefined;
  let loading: AbortController | undefined;
  function returnHome() {
    windowCells?.clear();
    obstacles = home;
  }
  const walker = createWalker(
    (x, y) => ground(data.ground, x, y),
    (x, y) => obstacles.surface(x, y),
  );
  function jump() {
    if (walk && !flight && !ride.riding()) walker.jump();
  }
  let pose: Pose = initial ?? {
    x: 0,
    y: 0,
    altitude: 320,
    heading: 0,
    pitch: -35,
  };
  let flight: Transition | undefined;
  let replaying = false;
  function interruptShot() {
    if (!replaying) return;
    replaying = false;
    flight = undefined;
    previousHeading = pose.heading;
  }
  let collision: Awaited<ReturnType<typeof createCollision>> | undefined;
  let walk = false,
    destroyed = false,
    request = 0,
    blocked = false;
  const ride = createRide(
    obstacles,
    () => {
      if (!walk || flight || destroyed) return;
      const state = walker.state(ground(data.ground, pose.x, pose.y));
      if (!state.immersion && !state.airborne) return pose;
    },
    (target) => {
      if (windowCells) {
        windowCells.stream(target.x, target.y);
        obstacles = windowCells.destination(target.x, target.y) ?? obstacles;
      }
      pose = target;
    },
    (snapshot) => {
      if (snapshot.source) {
        stop();
        walker.reset();
        orbit = 0;
      }
      onRide?.(snapshot, pose);
    },
    windowCells
      ? {
          streets: () => obstacles,
          ground: data.ground,
          at: ({ x, y }) => windowCells.destination(x, y),
          room: ({ x, y }) => {
            const area = windowCells.destination(x, y);
            return (
              !!area && area.onRoad(x, y, -0.75) && !area.obstructed(x, y, 0.76)
            );
          },
          ready: ({ x, y }) => {
            windowCells.stream(x, y);
            const area = windowCells.destination(x, y);
            return !!area && !area.obstructed(x, y, 0.62);
          },
        }
      : undefined,
  );

  function transition(target: Pose) {
    replaying = false;
    stop();
    lift.stop();
    orbit = 0;
    forwardThrust = bank = 0;
    boost = false;
    if (reduced) {
      previousHeading = target.heading;
      pose = target;
      flight = undefined;
    } else flight = { start: { ...pose }, target, progress: 0 };
  }
  function animate(dt: number) {
    if (flight && interpolate(pose, flight, dt)) {
      replaying = false;
      pose = flight.target;
      previousHeading = pose.heading;
      flight = undefined;
    }
  }
  function go(
    x: number,
    y: number,
    heading = 0,
    pitch = 0,
    faceTarget = false,
  ) {
    const district = inDistrict(x, y);
    if (!inCoverage(x, y) || (walk && !district))
      throw Error("Destination outside mode coverage");
    if (walk) {
      const point = faceTarget ? home.approach(x, y) : home.spawn(x, y);
      returnHome();
      ride.cancel();
      stop();
      orbit = 0;
      walker.reset();
      if (faceTarget && Math.hypot(x - point.x, y - point.y) > 1)
        heading = Math.atan2(x - point.x, y - point.y) / rad;
      pose = { ...point, heading: wrap(heading), pitch, altitude: 1.7 };
      flight = undefined;
      emit("relocate", { value: "jump" });
      return point;
    }
    if (faceTarget && y < -1700) heading = 180;
    const { east, north } = direction(heading);
    const px = (district ? bound : clampEast)(x - east * 340),
      py = (district ? bound : clampNorth)(y - north * 340);
    transition({
      x: px,
      y: py,
      heading: faceTarget
        ? wrap(Math.atan2(x - px, y - py) / rad)
        : wrap(heading),
      pitch:
        -Math.atan2(
          faceTarget
            ? 270 + ground(data.ground, px, py) - ground(data.ground, x, y)
            : 270,
          Math.hypot(x - px, y - py),
        ) / rad,
      altitude: 270,
    });
    emit("relocate", { value: "jump" });
    return { x: px, y: py };
  }
  async function mode(next: boolean, lake?: Point, target?: Point) {
    loading?.abort();
    loading = undefined;
    const id = ++request;
    if (walk === next) return;
    if (next) {
      let controller: AbortController | undefined;
      try {
        const aim = flight?.target ?? pose;
        const { east, north } = direction(aim.heading);
        const distance =
          aim.altitude / Math.tan(Math.max(20, -aim.pitch) * rad);
        if (target && !inCoverage(target.x, target.y))
          throw new RangeError("Outside coverage");
        const focus = target ?? aim;
        let x = target?.x ?? clampEast(aim.x + distance * east),
          y = target?.y ?? clampNorth(aim.y + distance * north);
        let cell: District | undefined;
        if (!lake && !inDistrict(focus.x, focus.y)) {
          if (!loadRegion)
            throw new RangeError("Walking requires district coverage");
          if (inDistrict(x, y)) {
            x = aim.x;
            y = aim.y;
          }
          controller = loading = new AbortController();
          cell = await loadRegion(x, y, data.ground, controller.signal);
          if (destroyed || request !== id) return;
        }
        const nextIndex = cell ? indexObstacles(cell) : home;
        let point: Point;
        try {
          point = lake ?? nextIndex.spawn(x, y);
          if (cell && Math.hypot(point.x - x, point.y - y) > 300)
            throw new RangeError("No nearby road");
        } catch {
          throw new RangeError("No clear landing nearby");
        }
        const physics = await createCollision({
          ...home,
          nearby: (a, b) => windowCells?.nearby(a, b) ?? home.nearby(a, b),
        });
        if (destroyed || request !== id) {
          physics.destroy();
          return;
        }
        obstacles = nextIndex;
        windowCells?.enter(point, nextIndex, controller);
        loading = undefined;
        collision = physics;
        const heading = cell
          ? streetHeading(
              point,
              aim.heading,
              (a, b) =>
                !cell.inside?.(a, b) || nextIndex.obstructed(a, b, 0.45),
            )
          : aim.heading;
        transition({ ...point, altitude: 1.7, heading, pitch: 0 });
      } catch (error) {
        controller?.abort();
        if (loading === controller) loading = undefined;
        throw error;
      }
    } else {
      ride.cancel();
      input.release();
      collision?.destroy();
      collision = undefined;
      goAbove();
      returnHome();
    }
    walker.reset();
    walk = next;
  }
  function goAbove() {
    const { east, north } = direction(pose.heading);
    transition({
      x: (obstacles !== home ? clampEast : bound)(pose.x - east * 340),
      y: (obstacles !== home ? clampNorth : bound)(pose.y - north * 340),
      heading: pose.heading,
      pitch: -38,
      altitude: 270,
    });
  }
  function translate(right: number, forward: number, current = 0) {
    const { east, north } = direction(pose.heading);
    let dx = right * north + forward * east + current,
      dy = forward * north - right * east;
    if (walk) {
      const length = Math.hypot(dx, dy);
      if (length > 0) {
        const slope =
          ground(data.ground, pose.x + dx / length, pose.y + dy / length) -
          ground(data.ground, pose.x, pose.y);
        const pace = clamp(1 - 1.8 * slope, 0.4, 1.08) / Math.hypot(1, slope);
        dx *= pace;
        dy *= pace;
      }
    }
    if (walk) windowCells?.stream(pose.x, pose.y);
    const p = collision?.sweep(pose.x, pose.y, dx, dy) ?? {
      x: pose.x + dx,
      y: pose.y + dy,
      blocked: false,
    };
    if (walk && movingObstacle?.(pose, p)) {
      blocked = true;
      return;
    }
    if (walk && windowCells) {
      const next = windowCells.destination(p.x, p.y);
      if (!next) {
        blocked = true;
        return;
      }
      obstacles = next;
    }
    const nextX = walk && !windowCells ? bound(p.x) : clampEast(p.x);
    const nextY = walk && !windowCells ? bound(p.y) : clampNorth(p.y);
    if (!inCoverage(nextX, nextY)) {
      blocked = true;
      return;
    }
    pose.x = nextX;
    pose.y = nextY;
    blocked ||= p.blocked || pose.x !== p.x || pose.y !== p.y;
  }
  function look(dx: number, dy: number) {
    if (flight) return;
    if (ride.riding()) {
      orbit = wrap(orbit + dx * 0.22);
      return;
    }
    if (dx || dy) orbit = 0;
    pose.heading = wrap(pose.heading + dx * 0.22);
    pose.pitch = clamp(pose.pitch - dy * 0.2, -89, 85);
  }
  function pan(dx: number, dy: number) {
    interruptShot();
    if (flight || (walk && !chase)) return;
    if (chase) {
      orbit = wrap(orbit - dx * 0.4 * movement.sensitivity);
      pose.pitch = clamp(pose.pitch + dy * 0.17, -85, 80);
      return;
    }
    const scale = pose.altitude / Math.max(1, canvas.clientHeight);
    translate(-dx * scale, dy * scale);
  }
  function zoom(steps: number) {
    interruptShot();
    if (!walk && !flight) {
      lift.stop();
      pose.altitude = clamp(pose.altitude * Math.exp(-steps * 0.24), 4, 1400);
    }
  }
  const input = attachInput(canvas, {
    look(dx, dy) {
      interruptShot();
      if (flight) return;
      const apply = reduced ? look : rotation.queue;
      apply(
        dx * movement.sensitivity,
        dy * movement.sensitivity * (movement.invertY ? -1 : 1),
      );
    },
    stop() {
      stop();
      ride.brake(false);
    },
    pan,
    zoom,
    jump,
    walk: () => walk,
    chase: () => chase,
  });
  function steer(dt: number) {
    const { right, forward, up, fast, low, turn, tilt } = input.sample();
    const delta = rotation.sample(dt);
    look(delta.x + turn * 360 * dt, delta.y - tilt * 320 * dt);
    const multiplier = walk && low ? 0.45 : fast ? movement.sprint : 1;
    if (forward || right) orbit = 0;
    if (walk) {
      const rate = movement.walkSpeed * multiplier;
      return walker.step(dt, pose, right, forward, low, rate, translate);
    } else {
      const gain = 1 - Math.exp(-dt * 6);
      forwardThrust += (clamp(forward, -1, 1) - forwardThrust) * gain;
      const yaw = wrap(pose.heading - previousHeading + 180) - 180;
      bank += (clamp(right * 0.68 + yaw / (dt * 115), -1, 1) - bank) * gain;
      boost = fast && Boolean(forward || right || up);
      previousHeading = pose.heading;
      const floor = Math.max(
        4,
        obstacles.clearance(pose.x, pose.y) +
          1.7 -
          ground(data.ground, pose.x, pose.y),
      );
      pose.altitude = lift.step(
        pose.altitude,
        dt,
        up,
        movement.flySpeed * multiplier,
        floor,
      );
    }
    const speed =
      multiplier * clamp(pose.altitude * 0.6, 12, 250) * movement.flySpeed;
    const step = glide.advance(
      right,
      forward,
      speed,
      dt,
      right || forward ? 7 : 11,
    );
    translate(step.right, step.forward);
  }
  async function swim(x: number, y: number, heading: number) {
    const { level, depth } = home.surface(x, y);
    if (depth < 0.9 || home.clearance(x, y, 0.6) > -Infinity)
      throw new Error("Choose clear, deep water");
    if (!walk) await mode(true, { x, y });
    if (!walk || destroyed) return;
    returnHome();
    ride.cancel();
    stop();
    flight = undefined;
    orbit = 0;
    pose = { x, y, heading: wrap(heading), pitch: 0, altitude: 1.7 };
    walker.enter(level);
    emit("relocate", { value: "jump" });
  }
  function update(dtSeconds: number) {
    const dt = clamp(dtSeconds, 0, 0.1);
    const startX = pose.x,
      startY = pose.y;
    blocked = false;
    if (replaying) {
      const { forward, right, up, turn, tilt } = input.sample();
      if (forward || right || up || turn || tilt) interruptShot();
    }
    const controls = ride.riding() ? input.sample() : undefined;
    const drive = controls && ride.drive(controls.forward);
    const steering = !flight && !controls;
    if (flight) animate(dt);
    else if (controls && dt) {
      const { right, turn, forward } = controls;
      const delta = rotation.sample(dt);
      if (forward && !right && !turn && !delta.x) orbit = 0;
      look(delta.x + (right + turn) * dt * 360, 0);
    } else if (dt) steer(dt);
    const { x, y, heading, pitch } = pose;
    const clearance =
      walk && !flight
        ? -Infinity
        : obstacles.clearance(x, y, flight ? 0.32 : 3) + 1.7;
    const state = walker.state(ground(data.ground, x, y));
    const gait =
      walk && !chase && !reduced && !state.airborne
        ? Math.min(1, state.speed / 2) * (1 - state.immersion)
        : 0;
    const bob = 0.014 * gait * Math.sin((4 * Math.PI * state.stride) / 1.65);
    const z = Math.max(
      clearance,
      state.feetZ + pose.altitude - 0.58 * state.crouchAmount + bob,
    );
    return {
      x,
      y,
      z,
      ...state,
      drive,
      speed: walk
        ? state.speed
        : dt
          ? Math.hypot(x - startX, y - startY) / dt
          : 0,
      heading,
      pitch,
      blocked,
      orbit,
      forwardThrust,
      bank,
      boost,
      vertical: lift.velocity,
      falling: lift.falling,
      transitioning: !!flight,
      travel: steering ? Math.hypot(x - startX, y - startY) : 0,
    };
  }
  function destroy() {
    destination?.cancel();
    destroyed = true;
    windowCells?.clear();
    loading?.abort();
    collision?.destroy();
    collision = undefined;
    input.destroy();
  }
  return {
    ride,
    destination,
    go,
    frame() {
      if (!walk && !flight) return { ...pose };
    },
    get replaying() {
      return replaying;
    },
    replayShot(start: Pose, end: Pose) {
      if (walk || (flight && !replaying)) return;
      pose = { ...start };
      transition({ ...end });
      replaying = !!flight;
      emit("relocate", { value: "jump" });
    },
    interruptShot,
    scenic(target: Pose) {
      if (walk) return;
      transition(target);
      emit("relocate", { value: "jump" });
    },
    swim,
    weather: walker.weather,
    mode: (next: boolean, target?: Point) => mode(next, undefined, target),
    update,
    zoom,
    chase(on: boolean) {
      chase = on;
      if (!on && !ride.riding()) orbit = 0;
    },
    level(height: number) {
      interruptShot();
      if (!walk && !flight) lift.level(height);
    },
    drop() {
      interruptShot();
      if (!walk && !flight) lift.drop();
    },
    districtAccess: {
      footBlocked: home.footBlocked,
      obstructed: home.obstructed,
    },
    footBlocked: (x: number, y: number, r: number) =>
      obstacles.footBlocked(x, y, r),
    occupied: (x: number, y: number, margin: number) =>
      Number.isFinite(obstacles.clearance(x, y, margin)),
    terrain: (x: number, y: number) => ground(data.ground, x, y),
    clearance: (x: number, y: number, radius = 1) =>
      Math.max(ground(data.ground, x, y), obstacles.clearance(x, y, radius)) +
      1,
    configure(settings: Movement) {
      movement = settings;
    },
    jump,
    lock: input.lock,
    crouch: input.crouch,
    sprint: input.sprint,
    move: input.move,
    north: () => {
      interruptShot();
      rotation.reset();
      orbit = 0;
      pose.heading = 0;
      if (flight) flight.target.heading = 0;
    },
    destroy,
  };
}
