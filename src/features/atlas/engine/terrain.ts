import { cityBounds, inDistrict } from "../coverage";

const heights = new WeakMap<number[][], Int16Array>();
const columns = (cityBounds.east - cityBounds.west) / 32 + 1;
const rows = (cityBounds.north - cityBounds.south) / 32 + 1;
export function attachTerrain(grid: number[][], bytes: ArrayBuffer) {
  if (bytes.byteLength !== columns * rows * 2)
    throw Error("Invalid regional elevation grid");
  const decoded = new Int16Array(bytes);
  for (let row = 0; row < decoded.length; row += columns)
    for (let i = row + 1; i < row + columns; i++) decoded[i] += decoded[i - 1];
  heights.set(grid, decoded);
}
function sample(values: Int16Array, x: number, y: number) {
  const u = Math.min(columns - 1, Math.max(0, (x - cityBounds.west) / 32));
  const v = Math.min(rows - 1, Math.max(0, (y - cityBounds.south) / 32));
  const i = Math.min(columns - 2, Math.floor(u)),
    j = Math.min(rows - 2, Math.floor(v));
  const a = u - i,
    b = v - j,
    k = j * columns + i;
  return (
    (values[k] * (1 - Math.max(a, b)) +
      values[k + columns + 1] * Math.min(a, b) +
      values[k + (a > b ? 1 : columns)] * Math.abs(a - b)) /
    50
  );
}

export function ground(grid: number[][], x: number, y: number) {
  const regional = !inDistrict(x, y) && heights.get(grid);
  if (regional) return sample(regional, x, y);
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
