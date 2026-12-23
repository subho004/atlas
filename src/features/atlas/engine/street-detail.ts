import { asset } from "@/lib/assets";
import type { Matrix4, Primitive, Scene } from "cesium";
import type { Library } from "./environment";
import { crossingAprons, type Access } from "./crossing-aprons";
import { cellKey, cellSize, inDistrict } from "../coverage";
import { loadWalkCell } from "./navigation/regional-walk";
import { streetSites, size, key, type Sites } from "./street-detail-sites";
import { streetMesh, type Mesh } from "./street-detail-mesh";
import { lampPost, planting, furnishRoad } from "./street-detail-road";
import { garden } from "./street-detail-garden";
import { facades } from "./street-detail-frontage";

export const streetVertex = `
in vec3 position3DHigh;
in vec3 position3DLow;
in float batchId;
in vec4 color;
out vec4 v_tone;
out vec3 v_positionEC;
out vec3 v_world;
out float v_day;
void main(){
 vec4 p=czm_computePosition();
 v_world=position3DHigh+position3DLow;
 v_positionEC=(czm_modelViewRelativeToEye*p).xyz;
 v_tone=color;
 v_day=smoothstep(-.11,.13,dot(czm_sunDirectionEC,czm_normal*vec3(0.,0.,1.)));
 gl_Position=czm_modelViewProjectionRelativeToEye*p;
}`;
const fragmentShaderSource = `
in vec4 v_tone;
in vec3 v_positionEC;
in vec3 v_world;
in float v_day;
uniform float u_wet;
void main(){
 vec3 n=normalize(cross(dFdx(v_positionEC),dFdy(v_positionEC)));
 float direct=max(0.,dot(n,czm_sunDirectionEC));
 float grain=fract(sin(dot(floor(v_world*36.),vec3(.43,.59,.27)))*12931.);
 float level=mix(.21,.72+direct*.36,v_day)*(1.-u_wet*.22);
 vec3 tone=v_tone.rgb*level*(.94+.12*grain);
 if(v_tone.g>v_tone.r*1.10 && v_tone.g>v_tone.b*1.35){
   float rim=1.-smoothstep(.06,.71,abs(dot(n,normalize(v_positionEC))));
   float texel=gardenSample(v_world);
   if(texel<.456+.105*rim)discard;
   tone*=clamp(.63+3.1*(texel-.51),.36,1.76);
 }else if(v_tone.a<.1&&abs(v_tone.r-v_tone.g)<.1){
   tone*=paverSample(v_world);
 }
 tone+=v_tone.a*vec3(.97,.81,.53)*(1.-v_day);
 out_FragColor=vec4(tone,1.);
}`;
export function furnish(
  sites: Sites,
  i: number,
  j: number,
  grid: number[][],
  eco: boolean,
  distant = false,
) {
  const site = sites.get(key(i, j));
  if (!site) return;
  const m = streetMesh(grid);
  garden(m, site, i, j, eco || distant);
  for (const axis of site.axes) furnishRoad(m, site, axis, i, j, eco);
  for (const lamp of site.lamps) lampPost(m, lamp, eco);
  if (!eco && !distant)
    for (const [x, y] of site.trunks) {
      if (Math.floor(x / size) === i && Math.floor(y / size) === j) {
        for (let k = 0; k < 5; k++)
          planting(
            m,
            x + 0.49 * Math.cos(k * 1.257),
            y + 0.49 * Math.sin(k * 1.257),
            0.43,
          );
      }
    }
  facades(m, site, i, j, eco || distant);
  return m.indices.length ? m : undefined;
}
export function streetGeometry(C: Library, m: Mesh) {
  const positions = new Float64Array(m.xyz);
  const attributes = new C.GeometryAttributes();
  attributes.position = new C.GeometryAttribute({
    componentDatatype: C.ComponentDatatype.DOUBLE,
    componentsPerAttribute: 3,
    values: positions,
  });
  attributes.color = new C.GeometryAttribute({
    componentDatatype: C.ComponentDatatype.UNSIGNED_BYTE,
    componentsPerAttribute: 4,
    values: new Uint8Array(m.rgb),
    normalize: true,
  });
  return new C.Geometry({
    attributes,
    indices:
      positions.length > 196605
        ? new Uint32Array(m.indices)
        : new Uint16Array(m.indices),
    primitiveType: C.PrimitiveType.TRIANGLES,
    boundingSphere: C.BoundingSphere.fromVertices(positions),
  });
}
type Activity = {
  x: number;
  y: number;
  walk: boolean;
  rain: boolean;
  compact: boolean;
  eco: boolean;
};
type Cell = { sites: Sites; x: number; y: number };
export function streetDetail(
  C: Library,
  scene: Scene,
  frame: Matrix4,
  grid: number[][],
) {
  const loaded = new Map<string, Cell>();
  const home: Cell = { sites: new Map(), x: 0, y: 0 };
  const chunks = new Map<
    number,
    { cell: Cell; primitive?: Primitive; distant: boolean }
  >();
  let lastEco = false,
    settled = Infinity;
  const uniforms = { u_wet: 0 };
  const material = new C.Material({
    translucent: false,
    fabric: {
      type: "AtlasStreetDetail",
      uniforms: {
        leafAtlas: asset("/atlas/materials/leafy_grass.webp"),
        paverAtlas: asset("/atlas/materials/concrete_pavers_02.webp"),
      },
      source: `
float gardenSample(vec3 p){
 vec2 q=(p.xy+p.z*vec2(.37,.82))*.38;
 return texture(leafAtlas,fract(q)).g;
}
float paverSample(vec3 p){
 vec2 q=(p.xy+p.z*vec2(.63,.77))*.35;
 return .72+.53*texture(paverAtlas,fract(q)).g;
}`,
    },
  });
  const appearance = Object.assign(
    new C.Appearance({
      material,
      translucent: false,
      closed: false,
      vertexShaderSource: streetVertex,
      fragmentShaderSource,
      renderState: { depthTest: { enabled: true }, cull: { enabled: false } },
    }),
    { uniforms },
  );
  const load: typeof loadWalkCell = async (x, y, ground, signal) => {
    const data = await loadWalkCell(x, y, ground, signal);
    signal.throwIfAborted();
    const { sites, poles, trees } = streetSites(data);
    const id = cellKey(x, y);
    const cell = {
      sites,
      x: Math.floor(x / cellSize) * cellSize,
      y: Math.floor(y / cellSize) * cellSize,
    };
    settled = Infinity;
    loaded.set(id, cell);
    signal.addEventListener(
      "abort",
      () => {
        if (loaded.get(id) === cell) {
          loaded.delete(id);
          settled = Infinity;
        }
      },
      { once: true },
    );
    return { ...data, trunks: [...data.trunks, ...trees], poles };
  };
  function add(
    i: number,
    j: number,
    cell: Cell,
    eco: boolean,
    distant: boolean,
    access?: Access,
  ) {
    const mesh =
      cell === home && access
        ? crossingAprons(grid, i, j, access, eco || distant)
        : furnish(cell.sites, i, j, grid, eco, distant);
    if (!mesh) return;
    const primitive = new C.Primitive({
      geometryInstances: new C.GeometryInstance({
        geometry: streetGeometry(C, mesh),
      }),
      modelMatrix: frame,
      appearance,
      allowPicking: false,
      asynchronous: false,
      compressVertices: false,
      shadows:
        eco || distant ? C.ShadowMode.RECEIVE_ONLY : C.ShadowMode.ENABLED,
    });
    scene.primitives.add(primitive);
    return primitive;
  }
  function clear() {
    for (const { primitive } of chunks.values())
      if (primitive) scene.primitives.remove(primitive);
    chunks.clear();
    settled = Infinity;
  }
  function update(state: Activity, access?: Access) {
    const { x, y, walk, rain } = state;
    const eco = state.eco || state.compact;
    if (!walk || lastEco !== eco) clear();
    lastEco = eco;
    if (!walk) return;
    uniforms.u_wet = Number(rain);
    for (const [id, cell] of loaded) {
      if (
        x < cell.x - 100 ||
        x > cell.x + cellSize + 100 ||
        y < cell.y - 100 ||
        y > cell.y + cellSize + 100
      )
        loaded.delete(id);
    }
    if (!access && !loaded.size && !chunks.size) return;
    const i = Math.floor(x / size),
      j = Math.floor(y / size);
    if (settled === key(i, j)) return;
    const keep = new Set<number>();
    let budget = 2;
    for (let r = 0; r <= (eco ? 1 : 2); r++)
      for (let a = i - r; a <= i + r; a++)
        for (let b = j - r; b <= j + r; b++) {
          if (Math.max(Math.abs(i - a), Math.abs(j - b)) !== r) continue;
          const cell =
            access && inDistrict((a + 0.5) * size, (b + 0.5) * size)
              ? home
              : loaded.get(cellKey(a * size, b * size));
          if (!cell) continue;
          const id = key(a, b);
          const old = chunks.get(id);
          const distant = r === 2;
          if (
            old &&
            (old.cell !== cell || (old.distant && !distant && budget > 0))
          ) {
            if (old.primitive) scene.primitives.remove(old.primitive);
            chunks.delete(id);
          }
          keep.add(id);
          if (old?.distant && !distant && budget === 0) continue;
          if (!chunks.has(id) && budget > 0) {
            chunks.set(id, {
              cell,
              distant,
              primitive: add(a, b, cell, eco, distant, access),
            });
            budget--;
          }
        }
    if (budget > 0) settled = key(i, j);
    for (const [id, entry] of chunks)
      if (!keep.has(id)) {
        if (entry.primitive) scene.primitives.remove(entry.primitive);
        chunks.delete(id);
      }
  }
  return {
    load,
    update,
    destroy() {
      clear();
      loaded.clear();
      if (!material.isDestroyed()) material.destroy();
    },
  };
}
