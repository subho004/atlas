import { random, type Plan } from "./schedule";
import { angle, at, type Edge } from "./network";

// Dimensions in bind-pose metres. Centre is the forward distance from hips
// to the middle of the collision box. The solver reads bones from each skin.
export const species = {
  dog: {
    asset: "canine",
    width: 0.32,
    length: 1.04,
    centre: 0,
    height: 0.43,
    min: 0.64,
    max: 1.12,
    speed: 0.75,
    variation: 1.02,
    stride: 0.683,
    offset: 0.21,
    duty: 0.565,
    lift: 0.049,
    trot: 1.05,
    blend: 0.62,
    span: 1.1,
    coats: [
      [1, 1, 1],
      [0.64, 0.61, 0.58],
      [1, 0.78, 0.62],
      [0.34, 0.36, 0.4],
      [0.83, 0.89, 0.99],
    ],
  },
  cat: {
    asset: "cat",
    width: 0.2,
    length: 0.62,
    centre: 0.045,
    height: 0.214,
    min: 0.77,
    max: 1.12,
    speed: 0.58,
    variation: 0.64,
    stride: 0.375,
    offset: 0.23,
    duty: 0.59,
    lift: 0.027,
    trot: 0.83,
    blend: 0.36,
    span: 0.96,
    coats: [
      [1, 1, 1],
      [0.5, 0.64, 0.8],
      [1, 0.69, 0.4],
      [0.27, 0.3, 0.36],
    ],
  },
  goat: {
    asset: "goat",
    width: 0.44,
    length: 1.29,
    centre: 0.105,
    height: 0.56,
    min: 0.76,
    max: 1.08,
    speed: 0.82,
    variation: 0.79,
    stride: 0.83,
    offset: 0.235,
    duty: 0.6,
    lift: 0.066,
    trot: 1.24,
    blend: 0.46,
    span: 1.56,
    coats: [
      [1, 1, 1],
      [0.86, 0.76, 0.57],
      [0.67, 0.51, 0.38],
      [0.74, 0.77, 0.79],
    ],
  },
  cow: {
    asset: "cow",
    width: 0.78,
    length: 2.42,
    centre: 0.235,
    height: 1,
    min: 0.83,
    max: 1.03,
    speed: 0.8,
    variation: 0.46,
    stride: 1.36,
    offset: 0.25,
    duty: 0.64,
    lift: 0.083,
    trot: Infinity,
    blend: 1,
    span: 2.84,
    coats: [
      [1, 1, 1],
      [0.87, 0.77, 0.62],
      [0.7, 0.7, 0.73],
      [0.54, 0.37, 0.25],
    ],
  },
} as const;
export type Species = keyof typeof species;
export function isAnimal(kind: string): kind is Species {
  return Object.hasOwn(species, kind);
}
export function animalScale(kind: Species, seed: number) {
  const { min, max } = species[kind];
  return min + (max - min) * random(seed + 641);
}
export function coat(kind: Species, seed: number) {
  const palette = species[kind].coats;
  return palette[(seed >>> 8) % palette.length];
}
export function footprint(kind: Species, seed: number) {
  const scale = animalScale(kind, seed),
    { length, width } = species[kind];
  return { length: length * scale, width: width * scale };
}

export function canFollow(kind: Species, e: Edge, width: number) {
  if (e.kind === 2)
    return (
      kind === "dog" || kind === "cat" || (e.width >= 1.5 && e.length >= 3)
    );
  if (e.kind !== 1 || e.width < width + 0.32) return false;
  if (kind === "cow" || kind === "goat") {
    if (
      e.zone !== 0 ||
      e.width < (kind === "cow" ? 1.2 : 1.16) ||
      e.length < (kind === "cow" ? 6 : 2)
    )
      return false;
    const start = e.line[0],
      end = e.line[e.line.length - 1];
    return Math.hypot(end[0] - start[0], end[1] - start[1]) >= 0.965 * e.length;
  }
  return true;
}

// Both directions must lead out of the carriageway. Only allow sharp
// livestock turns at a zebra with a clear, compatible far verge.
export function livestockTurn(kind: "cow" | "goat", from: Edge, to: Edge) {
  const limit =
    from.kind === 2 || to.kind === 2 ? 1.92 : kind === "cow" ? 0.66 : 1.12;
  return Math.abs(angle(at(to, 0).yaw - at(from, from.length).yaw)) <= limit;
}
export function landing(
  kind: "cow" | "goat",
  e: Edge,
  width: number,
  edges: Edge[],
) {
  return e.next.some((id) => {
    const exit = edges[id];
    return (
      exit.kind === 1 &&
      canFollow(kind, exit, width) &&
      livestockTurn(kind, e, exit)
    );
  });
}

// Only solitary footway candidates are eligible. No animal displaces a
// group member. A neighbourhood has a small shared budget for all species.
export function localAnimal(
  e: Edge,
  seed: number,
  p: Plan,
  counts: Record<Species, number>,
  edges: Edge[],
) {
  if (e.kind !== 1 || e.length <= 8 || e.width < 1.16) return;
  if (
    counts.dog < 4 &&
    random(seed + 314) < (e.zone === 4 ? 0.127 : e.zone === 0 ? 0.037 : 0)
  )
    return "dog";
  if (
    p.hour >= 6 &&
    p.hour < 18.75 &&
    !p.rain &&
    e.zone === 0 &&
    e.length >= 18
  ) {
    if (
      !counts.cow &&
      random(seed + 218) < 0.29 &&
      canFollow("cow", e, species.cow.width * species.cow.max) &&
      (e.width >= 1.5 ||
        e.next.some((id) => {
          const zebra = edges[id];
          return (
            zebra.kind === 2 &&
            canFollow("cow", zebra, 0.81) &&
            livestockTurn("cow", e, zebra) &&
            landing("cow", zebra, 0.81, edges)
          );
        }))
    )
      return "cow";
    if (
      !counts.goat &&
      random(seed + 611) < 0.019 &&
      canFollow("goat", e, species.goat.width * species.goat.max)
    )
      return "goat";
  }
  const chance =
    e.zone === 0
      ? 0.046
      : e.zone === 1 || e.zone === 6
        ? 0.041
        : e.zone === 4
          ? 0.021
          : 0;
  if (counts.cat < 2 && random(seed + 904) < chance * (p.rain ? 0.5 : 1))
    return "cat";
}

export function animalSpeed(kind: Species, seed: number, r: number) {
  const { speed, variation } = species[kind];
  return (speed + r * variation) * Math.sqrt(animalScale(kind, seed));
}

export function animalPace(kind: Species, life: number, seed: number) {
  const phase = seed & 255;
  const dog = kind === "dog";
  // Stagger brief inspections. The controller brakes and recovers normally.
  const cat = kind === "cat",
    cow = kind === "cow";
  const cycle =
    (dog ? 24 : cat ? 16 : cow ? 22.3 : 16.8) + random(seed + 47) * 5;
  const t = (life + random(seed + 122) * cycle) % cycle;
  const pause = cow ? 3.7 : dog ? 3.65 : cat ? 2.85 : 2.15;
  const ramp = Math.min(1, Math.max(0, (t - pause) * 1.7), (cycle - t) * 1.7);
  return (
    ramp *
    (1 +
      (cow ? 0.08 : cat ? 0.23 : 0.16) *
        Math.sin(life * (cat ? 1.4 : 0.72) + phase))
  );
}
