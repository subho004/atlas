export type Pose = {
  x: number;
  y: number;
  altitude: number;
  heading: number;
  pitch: number;
};

export type Transition = { start: Pose; target: Pose; progress: number };
export const wrap = (h: number) => ((h % 360) + 360) % 360;
export function interpolate(pose: Pose, flight: Transition, dt: number) {
  const { target, start } = flight;
  const distance = Math.hypot(target.x - start.x, target.y - start.y);
  const arc = Math.max(0, Math.min(1, (distance - 5100) / 10000));
  const p = (flight.progress = Math.min(
    1,
    flight.progress + dt / (1.2 + arc * 2.6),
  ));
  const t = p * p * p * (10 + p * (6 * p - 15));
  // Cover the horizontal distance above roof height, then land vertically.
  const travel =
    target.altitude === 1.7
      ? 1 - (1 - t) ** 3
      : start.altitude === 1.7
        ? t ** 3
        : t;
  pose.x = start.x + travel * (target.x - start.x);
  pose.y = start.y + travel * (target.y - start.y);
  pose.heading = wrap(
    start.heading + t * (wrap(target.heading - start.heading + 180) - 180),
  );
  pose.pitch = start.pitch + t * (target.pitch - start.pitch);
  const rise = Math.min(
    arc * 760,
    Math.max(0, 1400 - Math.max(start.altitude, target.altitude)),
  );
  pose.altitude =
    start.altitude +
    t * (target.altitude - start.altitude) +
    rise * 4 * t * (1 - t);
  return p >= 1;
}
