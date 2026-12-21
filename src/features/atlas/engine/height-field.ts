import { roofEvidence, type Accuracy, type Change } from "../accuracy";
import { cellKey, cellSize, inCoverage, inDistrict } from "../coverage";
import type { District } from "../data";
import { loadWalkCell } from "./navigation/regional-walk";
import { contains } from "./street-detail-sites";

type Building = {
  height: number;
  ring: number[][];
  flag?: string;
  change?: Change;
  id?: string;
};
type Anchor = { west: number; south: number };
type Publish = (pixels: Uint8Array, west: number, south: number) => void;
const size = 1024;
const bin = (n: number) => Math.floor(n / 128);

function index(
  buildings: Building[],
  accuracy: Accuracy | undefined,
  key: string,
) {
  const evidence = roofEvidence(accuracy, key);
  const bins = new Map<number, Building[]>();
  for (const [i, building] of buildings.entries()) {
    const { change, flag } = evidence(i, building.flag);
    const b =
      change || flag !== building.flag
        ? { ...building, change, flag }
        : building;
    let w = Infinity,
      s = Infinity,
      e = -Infinity,
      n = -Infinity;
    for (const [x, y] of b.ring) {
      w = Math.min(w, x);
      s = Math.min(s, y);
      e = Math.max(e, x);
      n = Math.max(n, y);
    }
    for (let i = bin(w); i <= bin(e); i++)
      for (let j = bin(s); j <= bin(n); j++) {
        const k = i * 1024 + j;
        const list = bins.get(k);
        if (list) list.push(b);
        else bins.set(k, [b]);
      }
  }
  return ({ west, south }: Anchor, result: Set<Building>) => {
    for (let i = bin(west); i <= bin(west + size); i++)
      for (let j = bin(south); j <= bin(south + size); j++)
        for (const b of bins.get(i * 1024 + j) ?? []) result.add(b);
  };
}

// Row zero is south for the typed-array texture. Polygon inspection keeps
// source precision independently of the one metre display raster.
function raster({ west, south }: Anchor, buildings: Building[]) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw Error("Canvas unavailable");
  for (const { height, ring, flag, change } of buildings) {
    const evidence = change
      ? 255
      : flag === "source"
        ? 170
        : flag === "satellite"
          ? 128
          : flag
            ? 85
            : 0;
    ctx.fillStyle =
      "rgb(" +
      Math.max(1, Math.min(255, Math.round(height))) +
      "," +
      evidence +
      ",0)";
    ctx.beginPath();
    for (const [x, y] of ring) ctx.lineTo(x - west, y - south);
    ctx.fill("evenodd");
  }
  const pixels = ctx.getImageData(0, 0, size, size).data;
  // Suppress barely covered pixels. Unpremultiplication at a one-byte
  // alpha edge can otherwise inflate a low roof into the highest band.
  for (let i = 0; i < pixels.length; i += 4)
    if (pixels[i + 3] < 128) pixels[i] = 0;
  canvas.width = 0;
  return new Uint8Array(pixels.buffer, pixels.byteOffset, pixels.length);
}

function tiles({ west, south }: Anchor) {
  const points = [];
  for (let i = Math.floor(west / cellSize); i * cellSize < west + size; i++)
    for (
      let j = Math.floor(south / cellSize);
      j * cellSize < south + size;
      j++
    ) {
      const x = (i + 0.5) * cellSize,
        y = (j + 0.5) * cellSize;
      if (inCoverage(x, y)) points.push({ x, y });
    }
  return points;
}

export function heightField(data: District, signal: AbortSignal) {
  let accuracy: Accuracy | undefined;
  let home: ReturnType<typeof index> | undefined;
  const cells = new Map<string, ReturnType<typeof index>>();
  let target: Anchor | undefined;
  let visible: { anchor: Anchor; buildings: Building[] } | undefined;
  let controller: AbortController | undefined;
  let retryAt = 0;
  function release() {
    controller?.abort();
    controller = target = visible = home = undefined;
    cells.clear();
  }
  signal.addEventListener("abort", release, { once: true });

  async function refresh(
    anchor: Anchor,
    request: AbortSignal,
    publish: Publish,
  ) {
    const selected = new Set<Building>();
    const points = tiles(anchor);
    const keys = new Set(points.map(({ x, y }) => cellKey(x, y)));
    for (const key of cells.keys()) if (!keys.has(key)) cells.delete(key);
    if (points.some(({ x, y }) => inDistrict(x, y))) {
      home ??= index(data.buildings, accuracy, "hsr");
      home(anchor, selected);
    }
    await Promise.all(
      points.map(async ({ x, y }) => {
        if (inDistrict(x, y)) return;
        const key = cellKey(x, y);
        let select = cells.get(key);
        if (!select) {
          const cell = await loadWalkCell(x, y, data.ground, request);
          request.throwIfAborted();
          select = index(cell.buildings, accuracy, key);
          cells.set(key, select);
        }
        select(anchor, selected);
      }),
    );
    request.throwIfAborted();
    const buildings = [...selected].sort((a, b) => a.height - b.height);
    const pixels = raster(anchor, buildings);
    visible = { anchor, buildings };
    publish(pixels, anchor.west, anchor.south);
  }
  function update(
    x: number,
    y: number,
    enabled: boolean,
    publish: Publish,
    onError: () => void,
    evidence?: Accuracy,
  ) {
    if (signal.aborted) return;
    if (accuracy !== evidence) {
      release();
      accuracy = evidence;
    }
    if (!enabled) {
      if (target) release();
      return;
    }
    const west = Math.round(x) - size / 2,
      south = Math.round(y) - size / 2;
    if (
      target &&
      Math.max(Math.abs(west - target.west), Math.abs(south - target.south)) <=
        256 &&
      performance.now() < retryAt
    )
      return;
    controller?.abort();
    controller = new AbortController();
    const current = controller;
    target = { west, south };
    retryAt = Infinity;
    const request = AbortSignal.any([
      controller.signal,
      AbortSignal.timeout(12000),
    ]);
    void refresh(target, request, publish).catch(() => {
      if (current.signal.aborted) return;
      current.abort();
      retryAt = performance.now() + 5000;
      onError();
    });
  }
  function inspect(x: number, y: number) {
    if (!visible)
      return target ? { coverage: "Loading local heights…" } : undefined;
    const {
      anchor: { west, south },
      buildings,
    } = visible;
    if (x < west || y < south || x >= west + size || y >= south + size)
      return { coverage: "Outside the loaded height area. Move closer." };
    for (let i = buildings.length - 1; i >= 0; i--) {
      const { ring, height, id, flag, change } = buildings[i];
      if (contains(ring, x, y)) return { height, id, flag, change };
    }
  }
  return { update, inspect };
}
