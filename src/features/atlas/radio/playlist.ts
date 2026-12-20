import { authorised, type Approved } from "./catalogue";

// Prefer unheard tracks, then reshuffle without repeating the current track.
export function advance(
  items: Approved[],
  current: Approved,
  direction: number,
  shuffle: boolean,
  recent: string[],
  now: number,
) {
  const tracks = items.filter(
    (t) =>
      t.station === current.station && t.kind === "track" && authorised(t, now),
  );
  if (!tracks.length) return;
  const index = tracks.indexOf(current);
  if (index < 0) return tracks[0];
  if (shuffle && tracks.length > 1) {
    const others = tracks.filter((t) => t !== current);
    const history = recent.flatMap((id) => others.filter((t) => t.id === id));
    if (direction < 0 && history.length) return history[0];
    const fresh = others.filter((t) => !recent.includes(t.id));
    const pool = fresh.length ? fresh : others;
    return pool[Math.floor(Math.random() * pool.length)];
  }
  return tracks[(index + tracks.length + direction) % tracks.length];
}

export function priorityGain(
  replay: boolean,
  duringShots: boolean,
  speaking: boolean,
  notice: boolean,
) {
  if (replay && !duringShots) return 0;
  if (speaking) return 0.18;
  return notice ? 0.45 : 1;
}
