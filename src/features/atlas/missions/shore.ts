/** Test dry walking positions against the released water boundaries around the trail. */
export function nearShore(water: number[][][], x: number, y: number) {
  return water.some((ring) =>
    ring.some(([ax, ay], i) => {
      const [bx, by] = ring[(i + 1) % ring.length];
      const dx = bx - ax,
        dy = by - ay;
      const t = Math.max(
        0,
        Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)),
      );
      return (x - ax - t * dx) ** 2 + (y - ay - t * dy) ** 2 <= 45 ** 2;
    }),
  );
}
