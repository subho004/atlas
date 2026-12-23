import type { Matrix4, Primitive, Scene } from "cesium";
import type { Library } from "./environment";
import type { Clump, lawn } from "./understory";
import { ground } from "./terrain";

const size = 8;
const bladesPerClump = 66;
const faces = [0, 1, 2, 2, 1, 3, 2, 3, 4];
// The chunk underfoot first, then its sides, then the corners.
const around = [
  [0, 0],
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
  [-1, -1],
  [-1, 1],
  [1, -1],
  [1, 1],
];

// One vertex attribute holds the height above the roots, the other a
// per-blade tone. Only the tip responds fully to a travelling gust.
const vertexShaderSource = `
in vec3 position3DHigh;
in vec3 position3DLow;
in float batchId;
in vec2 st;
uniform vec2 u_gust;
uniform vec3 u_tint;
out vec3 v_color;
out vec3 v_positionEC;
void main() {
  vec4 p=czm_computePosition();
  vec2 xy=position3DHigh.xy+position3DLow.xy;
  float phase=dot(xy,vec2(.53,.19));
  float wind=sin(phase-u_gust.x*1.92)+.38*sin(phase*2.2-u_gust.x*3.21);
  float range=length(p.xyz);
  float flex=st.x*smoothstep(.0,.16,st.x);
  p.x+=u_gust.y*wind*flex;
  p.y+=.26*u_gust.y*flex*sin(phase*3.-u_gust.x);
  p.z-=st.x*smoothstep(5.,7.42,range);
  // Vary the light at the scale of a clump as well as individual leaves.
  float patchTone=.926+.096*sin(xy.x*2.89+xy.y*1.23)+.083*sin(xy.y*4.-xy.x*2.);
  float mature=smoothstep(.84,1.,st.y);
  vec3 color=mix(vec3(.306,.391,.175),vec3(.56,.455,.235),mature);
  float edge=.51+.61*smoothstep(.0,.128,st.x);
  v_color=color*(.69+.43*st.y)*edge*patchTone*u_tint;
  v_positionEC=(czm_modelViewRelativeToEye*p).xyz;
  gl_Position=czm_modelViewProjectionRelativeToEye*p;
}`;

const fragmentShaderSource = `
in vec3 v_color;
in vec3 v_positionEC;
void main(){
  out_FragColor=vec4(v_color,1.);
}`;

export function blades(plants: Clump[], grid: number[][], eco: boolean) {
  const count = eco ? 26 : bladesPerClump;
  const n = plants.length * count;
  const positions = new Float64Array(n * 15),
    st = new Float32Array(n * 10),
    indices = new Uint16Array(n * 9);
  let vertex = 0,
    k = 0;
  function point(x: number, y: number, z: number, h: number, tone: number) {
    positions[vertex * 3] = x;
    positions[vertex * 3 + 1] = y;
    positions[vertex * 3 + 2] = z + h;
    st[vertex * 2] = h;
    st[vertex * 2 + 1] = tone;
    vertex++;
  }
  for (const plant of plants) {
    let seed = plant.key;
    const random = () =>
      (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    for (let i = 0; i < count; i++) {
      const a = random() * Math.PI * 2,
        dx = Math.cos(a),
        dy = Math.sin(a);
      const radius =
        (0.33 + 0.055 * Math.sin(plant.key + a * 3)) * Math.sqrt(random());
      const x = plant.x + radius * dx,
        y = plant.y + radius * dy;
      const z = ground(grid, x, y) + 0.007;
      const h = plant.height * (0.61 + 0.68 * random()) * (1 - radius * 0.96);
      const w = (0.0054 + 0.0069 * random()) * (eco ? 1.22 : 1);
      const bend = h * (0.17 + random() * 0.51),
        tone = random() * (plant.kind === 2 ? 1 : 0.91);
      const start = vertex;
      point(x - w * dy, y + w * dx, z, 0, tone);
      point(x + w * dy, y - w * dx, z, 0, tone);
      const u = x + 0.23 * bend * dx,
        v = y + 0.23 * bend * dy;
      point(u - 0.65 * w * dy, v + 0.65 * w * dx, z, h * 0.62, tone);
      point(u + 0.65 * w * dy, v - 0.65 * w * dx, z, h * 0.62, tone);
      point(x + bend * dx, y + bend * dy, z, h, tone);
      for (const off of faces) indices[k++] = start + off;
    }
  }
  return { positions, st, indices };
}

function geometry(C: Library, patch: ReturnType<typeof blades>) {
  const attributes = new C.GeometryAttributes();
  attributes.position = new C.GeometryAttribute({
    componentDatatype: C.ComponentDatatype.DOUBLE,
    componentsPerAttribute: 3,
    values: patch.positions,
  });
  attributes.st = new C.GeometryAttribute({
    componentDatatype: C.ComponentDatatype.FLOAT,
    componentsPerAttribute: 2,
    values: patch.st,
  });
  const boundingSphere = C.BoundingSphere.fromVertices(patch.positions);
  boundingSphere.radius += 0.25;
  return new C.Geometry({
    attributes,
    indices: patch.indices,
    primitiveType: C.PrimitiveType.TRIANGLES,
    boundingSphere,
  });
}

export function meadow(
  C: Library,
  scene: Scene,
  frame: Matrix4,
  grid: number[][],
  plant: ReturnType<typeof lawn>,
) {
  const chunks = new Map<number, Primitive | null>();
  const uniforms = { u_gust: new C.Cartesian2(), u_tint: new C.Cartesian3() };
  const appearance = Object.assign(
    new C.Appearance({
      translucent: false,
      closed: false,
      vertexShaderSource,
      fragmentShaderSource,
      renderState: { depthTest: { enabled: true }, cull: { enabled: false } },
    }),
    { uniforms },
  );
  let last = Infinity,
    pending: (readonly [number, number])[] = [];
  function build(x: number, y: number, eco: boolean) {
    const site = plant.area(x + size / 2, y + size / 2, size / 2);
    if (site.empty) return null;
    const plants = [];
    for (let i = x; i < x + size; i++)
      for (let j = y; j < y + size; j++) {
        const tuft = site.grass(i, j);
        if (tuft) plants.push(tuft);
      }
    if (!plants.length) return null;
    const primitive = new C.Primitive({
      geometryInstances: new C.GeometryInstance({
        geometry: geometry(C, blades(plants, grid, eco)),
      }),
      modelMatrix: frame,
      appearance,
      allowPicking: false,
      asynchronous: false,
      compressVertices: false,
      shadows: C.ShadowMode.RECEIVE_ONLY,
    });
    scene.primitives.add(primitive);
    return primitive;
  }
  return (
    x: number,
    y: number,
    active: boolean,
    wind: number,
    light: number,
    tint: number[],
    eco: boolean,
  ) => {
    const a = Math.floor(x / size),
      b = Math.floor(y / size);
    const key = (i: number, j: number) => 2 * (i * 1024 + j) + Number(eco);
    const id = active ? key(a, b) : Infinity;
    if (active) {
      C.Cartesian2.fromElements(
        performance.now() * 0.001,
        Math.min(0.32, wind * 0.022),
        uniforms.u_gust,
      );
      C.Cartesian3.fromElements(
        tint[0] * light,
        tint[1] * light,
        tint[2] * light,
        uniforms.u_tint,
      );
    }
    if (id !== last) {
      last = id;
      pending = active ? around.map(([i, j]) => [a + i, b + j] as const) : [];
      const keep = new Set(pending.map(([i, j]) => key(i, j)));
      for (const [k, item] of chunks)
        if (!keep.has(k)) {
          if (item) scene.primitives.remove(item);
          chunks.delete(k);
        }
      pending = pending.filter(([i, j]) => !chunks.has(key(i, j)));
    }
    // One chunk a frame: nine at once held up a frame on entering a park.
    const next = pending.shift();
    if (next) {
      const [i, j] = next;
      chunks.set(key(i, j), build(i * size, j * size, eco));
    }
  };
}
