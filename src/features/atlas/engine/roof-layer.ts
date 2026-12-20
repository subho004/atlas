import type {
  Cesium3DTile,
  Cesium3DTileset,
  Matrix4,
  Primitive,
  Scene,
} from "cesium";
import { cellKey, cellSize, inCoverage, inDistrict } from "../coverage";
import type { District } from "../data";
import type { Library } from "./environment";
import { loadWalkCell } from "./navigation/regional-walk";
import { streetMesh } from "./street-detail-mesh";
import { roofPrimitive } from "./roof-primitive";
import { rooftop } from "./roof-layout";

const size = 128;
const stations = new Set([
  "3487f961-cc49-4ec4-bed9-466a3e24c4e4",
  "8bf03ab4-092d-4484-84e8-e1d3b87772d3",
]);
type Building = { height: number; ring: number[][]; id?: string };
type Group = { parent: string; buildings: Building[]; hsr: boolean };
type Index = Map<number, Group[]>;
type Cell = { controller: AbortController; index?: Index; retry?: number };
type Batch = { primitive?: Primitive; near: boolean; last: number };
const key = (i: number, j: number) => i * 1024 + j;

// Match mesh_city.py's polygon centroid ownership even for lots across a seam.
function indexBuildings(rows: Building[], cell?: string) {
  const index: Index = new Map();
  for (const row of rows) {
    if (row.id && stations.has(row.id)) continue;
    const { ring, height } = row;
    let sx = 0,
      sy = 0,
      sum = 0;
    let [a, b] = ring[ring.length - 1];
    for (const [x, y] of ring) {
      const w = a * y - x * b;
      sum += w;
      sx += (x + a) * w;
      sy += (y + b) * w;
      a = x;
      b = y;
    }
    if (Math.abs(sum) < 20) continue;
    const x = sx / (3 * sum),
      y = sy / (3 * sum);
    const parent = cell
      ? cell + (height < 21 ? "-urban" : "") + ".glb"
      : Math.floor((x + cellSize) / 512) +
        "-" +
        Math.floor((y + cellSize) / 512) +
        ".glb";
    const id = key(Math.floor(x / size), Math.floor(y / size));
    const groups = index.get(id) ?? [];
    if (!groups.length) index.set(id, groups);
    let group = groups.find((g) => g.parent === parent);
    if (!group) {
      group = { parent, buildings: [], hsr: !cell };
      groups.push(group);
    }
    group.buildings.push(row);
  }
  return index;
}

// Match mesh_glb.py's round-to-even glTF position quantization.
export function roofHeight(metres: number, hsr: boolean) {
  const step = hsr ? 0.01 : 0.04;
  const scaled = metres / step,
    base = Math.floor(scaled);
  return (
    (scaled - base === 0.5 && base % 2 === 0 ? base : Math.round(scaled)) * step
  );
}

export function roofLayer(
  C: Library,
  scene: Scene,
  frame: Matrix4,
  data: District,
  tiles: Cesium3DTileset,
  region: Cesium3DTileset,
) {
  const home = indexBuildings(data.buildings);
  const cells = new Map<string, Cell>();
  const batches = new Map<Group, Batch>();
  const visible = new Set<string>();
  let tick = 0,
    wetness = 0;
  const wet = () => wetness;
  // Traversal callbacks only collect names. Mutate primitives before the next render.
  function shown(tile: Cesium3DTile) {
    const url = tile.content?.url;
    if (url) visible.add(url.slice(url.lastIndexOf("/") + 1).split("?")[0]);
  }
  const unsubscribe = [
    tiles.tileVisible.addEventListener(shown),
    region.tileVisible.addEventListener(shown),
  ];
  function acquire(id: string, x: number, y: number) {
    const cell: Cell = { controller: new AbortController() };
    cells.set(id, cell);
    const { signal } = cell.controller;
    void loadWalkCell(x, y, data.ground, signal)
      .then((d) => {
        if (!signal.aborted) cell.index = indexBuildings(d.buildings, id);
      })
      .catch(() => {
        cell.retry = tick + 600;
      });
  }
  function remove(batch: Batch) {
    if (batch.primitive) scene.primitives.remove(batch.primitive);
  }
  function build(group: Group, near: boolean) {
    const mesh = streetMesh(data.ground);
    for (const { ring, height } of group.buildings) {
      let high = -Infinity;
      for (const [x, y] of ring) high = Math.max(high, mesh.z(x, y));
      rooftop(
        mesh,
        ring,
        roofHeight(high + height, group.hsr),
        height,
        group.hsr,
        near,
      );
    }
    return mesh.indices.length
      ? roofPrimitive(C, scene, frame, mesh, wet)
      : undefined;
  }
  function update(
    x: number,
    y: number,
    altitude: number,
    eco: boolean,
    rain: number,
    heading = 0,
    pitch = -90,
  ) {
    wetness = rain;
    tick++;
    const angle = (heading * Math.PI) / 180;
    const reach = Math.min(
      1050,
      altitude / Math.tan((Math.max(20, -pitch) * Math.PI) / 180),
    );
    // Follow the sightline at skyline level. While descending keep the
    // foreground and the buildings under the camera in the same window.
    const lead =
      reach * (0.72 + 0.28 * Math.min(1, Math.max(0, (altitude - 300) / 350)));
    const cx = x + Math.sin(angle) * lead,
      cy = y + Math.cos(angle) * lead;
    const radius = eco ? 265 : 410;
    const keep = new Set<string>();
    const queue: { group: Group; near: boolean; distance: number }[] = [];
    let fetchBudget = 1;
    for (
      let i = Math.floor((cx - radius) / size);
      i <= Math.floor((cx + radius) / size);
      i++
    )
      for (
        let j = Math.floor((cy - radius) / size);
        j <= Math.floor((cy + radius) / size);
        j++
      ) {
        const u = (i + 0.5) * size,
          v = (j + 0.5) * size;
        const distance = (u - cx) ** 2 + (v - cy) ** 2;
        if (distance > radius ** 2 || !inCoverage(u, v)) continue;
        let index: Index | undefined = home;
        if (!inDistrict(u, v)) {
          const id = cellKey(u, v);
          keep.add(id);
          const cell = cells.get(id);
          if (
            (!cell || (cell.retry && tick > cell.retry)) &&
            fetchBudget &&
            (visible.has(id + ".glb") || visible.has(id + "-urban.glb"))
          ) {
            acquire(id, u, v);
            fetchBudget--;
          }
          index = cell?.index;
        }
        const groups = index?.get(key(i, j));
        if (!groups) continue;
        for (const group of groups) {
          if (!visible.has(group.parent)) continue;
          const batch = batches.get(group);
          const near =
            !eco && altitude < 155 && distance < (batch?.near ? 165 : 130) ** 2;
          if (batch) {
            batch.last = tick;
            if (batch.primitive) batch.primitive.show = true;
            if (batch.near === near) continue;
          }
          queue.push({ group, near, distance });
        }
      }
    for (const [id, cell] of cells)
      if (!keep.has(id)) {
        cell.controller.abort();
        cells.delete(id);
      }
    for (const [group, batch] of batches) {
      if (batch.last === tick) continue;
      if (batch.primitive) batch.primitive.show = false;
      if (
        tick - batch.last > 20 ||
        !visible.has(group.parent) ||
        batches.size > 80
      ) {
        remove(batch);
        batches.delete(group);
      }
    }
    visible.clear();
    queue.sort((a, b) => a.distance - b.distance);
    const start = performance.now();
    for (let i = 0; i < Math.min(queue.length, eco ? 1 : 2); i++) {
      const { group, near } = queue[i];
      const old = batches.get(group);
      if (old) remove(old);
      batches.set(group, { near, last: tick, primitive: build(group, near) });
      if (performance.now() - start > 3) break;
    }
  }
  return {
    update,
    destroy() {
      for (const off of unsubscribe) off();
      for (const cell of cells.values()) cell.controller.abort();
      for (const batch of batches.values()) remove(batch);
      cells.clear();
      batches.clear();
      visible.clear();
    },
  };
}
