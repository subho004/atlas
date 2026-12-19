// Shared by the offline orthographic bake and the renderer. The thirteenth
// view lies flat on the road, so it rotates continuously with the chassis.
export const cellWidth = 48,
  cellHeight = 32,
  overhead = 12;

export function fleetView(
  yaw: number,
  toEyeX: number,
  toEyeY: number,
  toEyeZ: number,
) {
  if (toEyeZ > 0.82 * Math.hypot(toEyeX, toEyeY)) return overhead;
  const angle = yaw + Math.atan2(toEyeX, toEyeY);
  return (
    ((Math.round((angle * overhead) / (2 * Math.PI)) % overhead) + overhead) %
    overhead
  );
}

export function projection(
  { width, length, height }: { width: number; length: number; height: number },
  index: number,
) {
  if (index === overhead) return { width: length, height: width, slope: 0 };
  const angle = (index * 2 * Math.PI) / overhead;
  const front = Math.abs(Math.cos(angle)),
    side = Math.abs(Math.sin(angle));
  // At eye level the ground occludes the bottom of the card. Limit the
  // near bumper drop to 6 cm even on a 12 m coach seen head-on.
  const depth = side * width + front * length;
  const slope = Math.min(0.11, 0.12 / depth);
  return {
    slope,
    width: front * width + side * length,
    height: height + slope * depth,
  };
}
