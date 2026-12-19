import { expect, it } from "vitest";
import { walkCamera } from "./walk-camera";

it.each([390 / 844, 820 / 854, 1440 / 864])(
  "keeps passers under the third-person lens at aspect %f",
  (aspect) => {
    for (const fov of [45, 72, 105]) {
      const { pitch, focus, range } = walkCamera(aspect, fov, 0);
      // Use the last unobstructed 16 cm boom increment.
      const radius = Math.floor(range / 0.16) * 0.16;
      const eye = focus - radius * Math.sin(pitch);
      const back = radius * Math.cos(pitch);
      expect(eye).toBeGreaterThan(2.2);
      const halfVertical = Math.atan(
        Math.tan((fov * Math.PI) / 360) / Math.max(1, aspect),
      );
      for (const height of [0, 1.85]) {
        const angle = Math.atan2(height - eye, back);
        expect(Math.abs(angle - pitch)).toBeLessThan(halfVertical);
      }
      expect(walkCamera(aspect, fov, 10).pitch).toBeGreaterThan(pitch);
    }
  },
);
