import { ground } from "./terrain";

export function waterLevel(grid: number[][], ring: number[][]): number {
  return (
    ring.reduce((z, [x, y]) => Math.max(z, ground(grid, x, y)), -Infinity) +
    0.22
  );
}
