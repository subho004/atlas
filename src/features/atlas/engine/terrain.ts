export function ground(grid: number[][], x: number, y: number) {
  const u = Math.min(127.999999, Math.max(0, x / 32 + 64));
  const v = Math.min(127.999999, Math.max(0, y / 32 + 64));
  const i = Math.floor(u),
    j = Math.floor(v),
    a = u - i,
    b = v - j;
  const south = grid[j],
    north = grid[j + 1];
  return (
    south[i] * (1 - Math.max(a, b)) +
    north[i + 1] * Math.min(a, b) +
    (a > b ? south[i + 1] : north[i]) * Math.abs(a - b)
  );
}
