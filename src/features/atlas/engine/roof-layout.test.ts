import { expect, it } from "vitest";
import { fits, layout, rooftop } from "./roof-layout";
import { streetMesh } from "./street-detail-mesh";
import { roofHeight } from "./roof-layer";

it("reserves the existing regional hut but upgrades the same HSR footprint", () => {
  const ring = [
    [0, 0],
    [16, 0],
    [16, 14],
    [0, 14],
  ];
  expect(layout(ring, 12, false)).toHaveLength(0);
  expect(layout(ring, 12, true).length).toBeGreaterThan(0);
  expect(
    layout(
      [
        [0, 0],
        [3, 0],
        [3, 5],
        [0, 5],
      ],
      12,
      true,
    ),
  ).toHaveLength(0);
});

it("rejects a narrow cut crossing the pad even when centre and corners fit", () => {
  const ring = [
    [-6, -5],
    [6, -5],
    [6, 6],
    [1.3, 6],
    [1.3, 0],
    [1, 0],
    [1, 6],
    [-6, 6],
  ];
  expect(fits(ring, { x: 0, y: 0, dx: 1, dy: 0, w: 4, d: 3 })).toBe(false);
  expect(fits(ring, { x: -2, y: 0, dx: 0.6, dy: 0.8, w: 3, d: 2 })).toBe(true);
});

it("matches the elevation precision of exported tiles", () => {
  expect(roofHeight(6.019, false)).toBe(6);
  expect(roofHeight(6.019, true)).toBeCloseTo(6.02);
  expect(roofHeight(6.031, false)).toBeCloseTo(6.04);
  expect(roofHeight(2.5 * 0.04, false)).toBe(0.08);
});

it("keeps separate service pads and consistent silhouettes inside the flight envelope", () => {
  const seen = new Set<string>();
  for (let i = 1; i <= 80; i++) {
    const x = i * 132.33;
    const ring = [
      [x, 0],
      [x + 17, 4],
      [x + 13, 21],
      [x - 4, 17],
    ];
    const items = layout(ring, 9, true);
    for (const [j, a] of items.entries()) {
      seen.add(a.kind);
      expect(fits(ring, a)).toBe(true);
      for (const b of items.slice(0, j)) {
        const clear = [a, b].some(({ dx, dy }) =>
          [
            [dx, dy],
            [-dy, dx],
          ].some(([u, v]) => {
            const span = (s: typeof a) =>
              Math.abs(u * s.dx + v * s.dy) * s.w +
              Math.abs(u * s.dy - v * s.dx) * s.d;
            return (
              Math.abs((b.x - a.x) * u + (b.y - a.y) * v) >
              (span(a) + span(b)) / 2 + 0.4
            );
          }),
        );
        expect(clear).toBe(true);
      }
    }
    const tops = [true, false].map((near) => {
      const m = streetMesh([]);
      rooftop(m, ring, 12, 9, true, near);
      if (!items.length) return 0;
      const heights = m.xyz.filter((_, i) => i % 3 === 2);
      expect(Math.min(...heights)).toBeCloseTo(12);
      expect(Math.max(...heights)).toBeLessThan(15.7);
      return Math.max(...heights);
    });
    expect(Math.abs(tops[0] - tops[1])).toBeLessThan(0.25);
  }
  for (const kind of ["tank", "pv", "heater", "stairs", "terrace"])
    expect(seen.has(kind)).toBe(true);
});
