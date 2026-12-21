// Metric render cells in the existing HSR frame. These are streaming bounds,
// independent of administrative boundaries and the search data crop.
export const cellSize = 2048;
export const cityBounds = {
  west: -16 * cellSize,
  south: -12 * cellSize,
  east: 16 * cellSize,
  north: 24 * cellSize,
};
export function inDistrict(x: number, y: number) {
  return Math.max(Math.abs(x), Math.abs(y)) <= cellSize;
}
export function inCoverage(x: number, y: number) {
  const { west, south, east, north } = cityBounds;
  return x >= west && x < east && y >= south && y < north;
}
export const clampEast = (x: number) =>
  Math.max(cityBounds.west + 2, Math.min(cityBounds.east - 2, x));
export const clampNorth = (y: number) =>
  Math.max(cityBounds.south + 2, Math.min(cityBounds.north - 2, y));
export function cellKey(x: number, y: number) {
  return Math.floor(x / cellSize) + "_" + Math.floor(y / cellSize);
}
