const rad = Math.PI / 180;

// Frame the upper torso. A fixed pitch puts the camera at head height
// on narrower screens, where the arm is shorter. Keep the lens above
// approaching walkers without bobbing in response to individual actors.
export function walkCamera(aspect: number, fov: number, look: number) {
  const range = Math.max(
    2.1,
    (Math.max(3.1, 2.45 * aspect) * Math.tan(36 * rad)) /
      Math.tan((fov * rad) / 2),
  );
  const tilt = Math.atan2(1.32, range);
  const pitch = Math.max(-78 * rad, Math.min(38 * rad, look * rad - tilt));
  return { range, pitch, focus: 1.24 };
}
