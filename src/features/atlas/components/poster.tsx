"use client";
import Image from "next/image";
import { useSyncExternalStore } from "react";

const still = () => () => {};

// The scene opens at the browser's own civil time, read as Bengaluru time.
/** Picks the light the live view will open with. */
export function posterName(now: number) {
  const date = new Date(now);
  const hour = date.getHours() + date.getMinutes() / 60;
  return hour >= 6.25 && hour < 18.25 ? "day" : "night";
}

/** A still of the opening view, shown until the first live frame. */
export function Poster() {
  // Unknown while prerendering, so nothing is drawn until the browser has it.
  const name = useSyncExternalStore(
    still,
    () => posterName(Date.now()),
    () => null,
  );
  if (!name) return null;
  return (
    <Image
      src={`/poster/${name}.webp`}
      alt=""
      fill
      unoptimized
      fetchPriority="high"
      loading="eager"
      className="pointer-events-none object-cover"
    />
  );
}
