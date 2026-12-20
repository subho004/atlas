export const features = {
  movement: "Walking",
  camera: "Camera",
  flight: "Flight",
  places: "Search",
  parks: "Local landmarks",
  interaction: "Right of way",
  architecture: "Buildings",
  life: "People",
  animals: "Wildlife",
  traffic: "Traffic",
  ride: "Rides",
  time: "Sun & clock",
  weather: "Weather",
  water: "Water",
  radio: "Radio",
  activity: "City rhythms",
} as const;
export type Feature = keyof typeof features;
export const signals = {
  relocate: "movement",
  pickup: "interaction",
  worksite: "parks",
  streetPerson: "life",
  streetMotor: "traffic",
  streetAnimal: "animals",
  mix: "radio",
  driving: "ride",
  pace: "time",
  gravity: "flight",
  wind: "weather",
  season: "weather",
  shadows: "time",
  walk: "movement",
  fly: "flight",
  camera: "camera",
  visit: "parks",
  search: "places",
  inspect: "architecture",
  pedestrian: "life",
  animal: "animals",
  bird: "animals",
  traffic: "traffic",
  yield: "interaction",
  crossing: "interaction",
  destination: "ride",
  dropoff: "ride",
  routeCancelled: "ride",
  board: "ride",
  journey: "ride",
  rideDistance: "ride",
  exit: "ride",
  time: "time",
  date: "time",
  activity: "activity",
  weather: "weather",
  swim: "water",
  radio: "radio",
  listen: "radio",
  radioFallback: "radio",
} as const satisfies Record<string, Feature>;
export type Signal = keyof typeof signals;
export type Rule = { event: Signal; value?: string; min?: number };
export type Step = {
  weather?: import("../climate").Weather;
  text: string;
  hint?: string;
  target?: { name: string; x: number; y: number; radius: number };
  any: Rule[];
  optional?: boolean;
};
export type Mission = {
  id: string;
  title: string;
  description: string;
  category: string;
  area?: { name: string; x: number; y: number };
  stage: number;
  difficulty: string;
  minutes: number;
  requires: Feature[];
  after?: string[];
  steps: Step[];
  points: number;
  badge: string;
};
