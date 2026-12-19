// Integrate velocity toward a local target exactly over each input interval.
export function createResponse() {
  let lateral = 0,
    longitudinal = 0;
  function reset() {
    lateral = longitudinal = 0;
  }
  function advance(
    right: number,
    forward: number,
    speed: number,
    dt: number,
    damping: number,
  ) {
    const scale = speed / Math.max(1, Math.hypot(right, forward));
    const x = right * scale,
      y = forward * scale;
    const gain = -Math.expm1(-damping * dt);
    const dx = (x - lateral) * gain,
      dy = (y - longitudinal) * gain;
    lateral += dx;
    longitudinal += dy;
    if (!x && Math.abs(lateral) < 0.001) lateral = 0;
    if (!y && Math.abs(longitudinal) < 0.001) longitudinal = 0;
    return { right: x * dt - dx / damping, forward: y * dt - dy / damping };
  }
  return { reset, advance, speed: () => Math.hypot(lateral, longitudinal) };
}

export function createLook() {
  let horizontal = 0,
    vertical = 0;
  function reset() {
    horizontal = vertical = 0;
  }
  function queue(x: number, y: number) {
    horizontal += x;
    vertical += y;
  }
  function sample(dt: number) {
    const gain = -Math.expm1(-45 * dt);
    const x = horizontal * gain,
      y = vertical * gain;
    horizontal -= x;
    vertical -= y;
    if (Math.abs(horizontal) < 0.001) horizontal = 0;
    if (Math.abs(vertical) < 0.001) vertical = 0;
    return { x, y };
  }
  return { queue, sample, reset };
}
