export const levels = [15, 60, 245, 700] as const;

export function createLift() {
  let velocity = 0,
    falling = false;
  let target: number | undefined;
  function stop() {
    velocity = 0;
    falling = false;
    target = undefined;
  }
  function level(value: number) {
    stop();
    target = value;
  }
  function drop() {
    target = undefined;
    falling = !falling;
  }
  function step(
    altitude: number,
    dt: number,
    up: number,
    speed: number,
    floor: number,
  ) {
    const limit = Math.min(180, Math.max(10, altitude * 0.42)) * speed;
    if (up) {
      falling = false;
      target = undefined;
    }
    const previous = velocity;
    if (falling) velocity = Math.max(-62, velocity - 9.81 * dt);
    else {
      const desired =
        target === undefined
          ? up * limit
          : Math.max(-limit, Math.min(limit, 3 * (target - altitude)));
      velocity += (desired - velocity) * (1 - Math.exp(-dt * 8));
    }
    const next = altitude + (velocity + previous) * dt * 0.5;
    if (next <= floor || next >= 1400) {
      stop();
      return Math.max(floor, Math.min(1400, next));
    }
    if (
      target !== undefined &&
      Math.abs(target - next) < 0.1 &&
      Math.abs(velocity) < 0.8
    ) {
      const reached = target;
      stop();
      return reached;
    }
    if (!up && !falling && target === undefined && Math.abs(velocity) < 0.03)
      velocity = 0;
    return next;
  }
  return {
    stop,
    level,
    drop,
    step,
    get falling() {
      return falling;
    },
    get velocity() {
      return velocity;
    },
  };
}
