import { signals, type Mission, type Step } from "./types";

export function dependencies(steps: Step[]) {
  const required = new Set(
    steps.flatMap((step) => step.any.map((rule) => signals[rule.event])),
  );
  for (const step of steps) {
    if (step.weather) required.add("weather");
    if (step.target) required.add("parks");
    if (step.any.some((r) => r.event === "driving" && r.value === "music"))
      required.add("radio");
  }
  return [...required];
}

export function define(
  id: string,
  title: string,
  category: string,
  minutes: number,
  description: string,
  steps: Step[],
  badge: string,
  stage = Math.min(5, steps.length),
): Mission {
  return {
    id,
    title,
    category,
    minutes,
    description,
    steps,
    badge,
    stage,
    difficulty:
      stage >= 5 || minutes >= 6
        ? "Advanced"
        : stage <= 2 && minutes <= 2
          ? "Easy"
          : "Standard",
    requires: dependencies(steps),
    points: 5 * (1 + Math.min(minutes, 6) + Math.floor(steps.length / 2)),
  };
}
