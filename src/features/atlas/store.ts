import type { SearchPlace } from "./search/contracts";
import type { Clock } from "./clock";
import { useShallow } from "zustand/react/shallow";
import type { Telemetry } from "./engine/telemetry";
import { defaults, savePreferences, type Preferences } from "./preferences";
import { create } from "zustand";
import type { District } from "./data";
import type { Season, Weather } from "./climate";
import type { createNavigation } from "./engine/navigation";
import type { Ride } from "./engine/navigation/ride";

export type Conditions = {
  clock: Clock;
  now: number;
  season: Season;
  weather: Weather;
  wind: number;
  water: boolean;
  shadows: boolean;
  quality: "Auto" | "High" | "Eco";
  /** Set while Auto quality is at its lowest tier. */
  lean?: boolean;
};
type Atlas = Conditions & {
  activity?: import("./engine/living/types").Counts;
  replay: number;
  preferences: Preferences;
  hidden: boolean;
  radioOpen: boolean;
  radioTab: "Stations" | "Personal" | "FM";
  panel:
    | "Features"
    | "Settings"
    | "Places"
    | "Environment"
    | "Controls"
    | "Sources"
    | "Missions"
    | "Profile"
    | "MyMissions"
    | null;
  worksite?: string;
  lastPlace?: string;
  selectedPlace?: SearchPlace;
  viewBounds?: [number, number, number, number];
  data?: District;
  nav?: ReturnType<typeof createNavigation>;
  ride?: Ride;
  status: string;
  failed: boolean;
  thirdPerson: boolean;
  falling: boolean;
  walk: boolean;
  immersion: number;
  switching: boolean;
  x: number;
  y: number;
  altitude: number;
  heading: number;
  blocked: boolean;
  telemetry?: Telemetry;
  fps: number;
  scale: number;
  memory: number;
  sun: number;
  azimuth: number;
  selection: string;
};
export const useAtlas = create<Atlas>(() => ({
  preferences: defaults,
  replay: 0,
  hidden: false,
  radioOpen: false,
  radioTab: "Stations",
  panel: null,
  status: "Loading Bengaluru",
  failed: false,
  thirdPerson: false,
  falling: false,
  walk: false,
  immersion: 0,
  switching: false,
  now: 0,
  clock: null,
  season: "Winter",
  weather: "Clear",
  wind: 3,
  water: true,
  shadows: true,
  quality: "Auto",
  x: 0,
  y: 0,
  altitude: 0,
  heading: 0,
  blocked: false,
  fps: 0,
  scale: 1,
  memory: 0,
  sun: 0,
  azimuth: 0,
  selection: "",
}));
export const patch = useAtlas.setState;
/** Subscribes to the named fields only, so other scene samples are ignored. */
export function useAtlasFields<K extends keyof Atlas>(...keys: K[]) {
  return useAtlas(
    useShallow(
      (s) =>
        Object.fromEntries(keys.map((key) => [key, s[key]])) as Pick<Atlas, K>,
    ),
  );
}
export async function switchMode(
  walk: boolean,
  target?: { x: number; y: number },
) {
  const { nav, switching } = useAtlas.getState();
  if (!nav || switching) return;
  patch({ switching: true, panel: null, selection: "" });
  try {
    if (target) await nav.mode(walk, target);
    else await nav.mode(walk);
    patch({ walk });
  } catch (error) {
    patch({
      selection:
        error instanceof RangeError
          ? "No clear landing nearby. Fly closer to a mapped street and try again."
          : "Walking unavailable. Retry after checking your connection.",
    });
  } finally {
    patch({ switching: false });
  }
}

export const swimPlace = "Agara Lake · swim";
export async function enterLake() {
  const { nav, switching, wind } = useAtlas.getState();
  if (!nav || switching) return;
  patch({
    switching: true,
    panel: null,
    selection: "",
    selectedPlace: undefined,
    water: true,
  });
  try {
    nav.weather(true, wind);
    await nav.swim(-40.46, 389.16, 135);
    patch({ walk: true, thirdPerson: true, lastPlace: swimPlace });
  } catch {
    patch({ selection: "Could not enter the lake. Try again." });
  } finally {
    patch({ switching: false });
  }
}

export function updatePreferences(values: Partial<Preferences>) {
  const preferences = { ...useAtlas.getState().preferences, ...values };
  savePreferences(preferences);
  patch({ preferences });
}

export function useConditions() {
  return useAtlas(
    useShallow((s) => ({
      clock: s.clock,
      now: s.now,
      sun: Math.round(s.sun),
      azimuth: s.azimuth,
      season: s.season,
      weather: s.weather,
      wind: s.wind,
      shadows: s.shadows,
      water: s.water,
      quality: s.quality,
      fps: s.fps,
      memory: s.memory,
      scale: s.scale,
      telemetry: s.telemetry,
    })),
  );
}
