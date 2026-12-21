import type { Rider } from "./routing";

// Only a single directed track is available. A narrow rider can filter
// beside a kerb pickup within the obstacle-checked half-width of that track.
export function passParked(
  a: Rider,
  nearby: Rider[],
  previous: number,
  dt: number,
) {
  if (
    a.width >= 1 ||
    a.edge.id < 0 ||
    a.edge.width < 7 ||
    a.trip ||
    a.pickup - a.s < 11 ||
    a.edge.length - a.s < 8
  )
    return;
  const room = (a.edge.width >= 8 ? 1.4 : 1.04) - a.width / 2 - 0.09;
  let offset = 0;
  for (const b of nearby) {
    if (!b.motor || b.edge !== a.edge || b.lateral >= 0 || b.pause <= 0)
      continue;
    const along = b.s - a.s;
    if (along > 10 || along < -(a.length + b.length) / 2 - 0.5) continue;
    const need = b.lateral + (a.width + b.width) / 2 + 0.24;
    if (need > room) return;
    offset = Math.max(offset, need);
  }
  if (offset > 0) a.lateral = Math.min(offset, previous + dt * 0.65);
}
