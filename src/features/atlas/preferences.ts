import { z } from "zod";
import { defaultMovement } from "./engine/navigation";

const schema = z.object({
  density: z.number().min(0).max(180).default(100),
  profile: z
    .enum(["Calendar", "Weekday", "Weekend", "Holiday"])
    .default("Calendar"),
  walkSpeed: z.number().min(1).max(8),
  sprint: z.number().min(1).max(4),
  flySpeed: z.number().min(0.25).max(3),
  sensitivity: z.number().min(0.25).max(3),
  invertY: z.boolean(),
  fov: z.number().min(45).max(105),
  showFps: z.boolean(),
  crosshair: z.boolean(),
  map: z.boolean(),
});
export type Preferences = z.infer<typeof schema>;
export const defaults: Preferences = {
  ...defaultMovement,
  density: 100,
  profile: "Calendar",
  fov: 72,
  crosshair: true,
  showFps: false,
  map: true,
};
const key = "atlas.preferences.v1";

export function readPreferences() {
  try {
    const result = schema.safeParse(
      JSON.parse(localStorage.getItem(key) ?? "null"),
    );
    return result.success ? result.data : defaults;
  } catch {
    return defaults;
  }
}
export function savePreferences(prefs: Preferences) {
  try {
    localStorage.setItem(key, JSON.stringify(prefs));
  } catch {
    // Session settings still work in browsers that block storage.
  }
}
