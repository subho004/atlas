import type { loadDistrict } from "../../data";
import type { Library } from "../environment";
import { ground } from "../terrain";
import type { Actor } from "./types";

export type Streetscape = Pick<
  Awaited<ReturnType<typeof loadDistrict>>,
  "buildings" | "ground" | "trunks" | "sizes"
>;
type Position = Pick<Actor, "x" | "y" | "z">;
const side = 1024;
const cell = (m: number) => Math.floor(m / 4) + side / 2;
const inside = (i: number) => i >= 0 && i < side;
const rays = Array.from({ length: 16 }, (_, i) => [
  Math.cos((i * Math.PI) / 8),
  Math.sin((i * Math.PI) / 8),
]);

// One signed altitude byte per four metres for the whole district. Rasterize
// facade edges, not filled plots. The view originates outside each building.
// Avoid an extra image decode and a skyline texture per vehicle shader.
export function cityHorizon(data: Streetscape) {
  const field = new Int8Array(side * side);
  function mark(x: number, y: number, altitude: number, leaf: boolean) {
    const i = cell(x),
      j = cell(y);
    if (!inside(i) || !inside(j)) return;
    const code = Math.min(127, Math.max(1, Math.round(altitude) + 32));
    const index = j * side + i;
    if (code >= Math.abs(field[index])) field[index] = leaf ? -code : code;
  }
  for (let i = 0; i < data.trunks.length; i++) {
    const [x, y] = data.trunks[i];
    const height = ground(data.ground, x, y) + data.sizes[2 * i] / 20;
    const spread = data.sizes[2 * i + 1] / 20;
    mark(x, y, height, true);
    if (spread > 2) {
      for (let r = 0; r < 16; r += 4)
        mark(
          x + 0.73 * spread * rays[r][0],
          y + 0.73 * spread * rays[r][1],
          height - 1,
          true,
        );
    }
  }
  for (const { ring, height } of data.buildings) {
    let top = -Infinity;
    for (const [x, y] of ring)
      top = Math.max(top, ground(data.ground, x, y) + height);
    for (let i = 0; i < ring.length; i++) {
      const [x, y] = ring[i],
        [u, v] = ring[(i + 1) % ring.length];
      const steps = Math.max(
        1,
        Math.ceil(Math.max(Math.abs(u - x), Math.abs(v - y)) / 2),
      );
      for (let j = 0; j < steps; j++)
        mark(x + ((u - x) * j) / steps, y + ((v - y) * j) / steps, top, false);
    }
  }
  return (a: Position, result: Float32Array) => {
    for (let i = 0; i < 16; i++) {
      const [dx, dy] = rays[i];
      let best = 0;
      for (let d = 4; d <= 48; d += 4) {
        const x = cell(a.x + d * dx),
          y = cell(a.y + d * dy);
        if (!inside(x) || !inside(y)) break;
        const code = field[y * side + x];
        if (!code) continue;
        const h = Math.abs(code) - 32 - a.z - 1.1;
        if (h > Math.abs(best) * d) best = (Math.sign(code) * h) / d;
      }
      result[i] = best / Math.sqrt(1 + best * best);
    }
  };
}

export function probe(C: Library, sample?: ReturnType<typeof cityHorizon>) {
  const target = new Float32Array(16),
    current = new Array<number>(16).fill(0);
  const matrix = new C.Matrix4();
  let x = Infinity,
    y = Infinity,
    last = -Infinity,
    id = NaN,
    seed = NaN;
  return (a: Actor, time: number) => {
    const elapsed = time - last;
    const reset =
      id !== a.id || seed !== a.seed || elapsed < 0 || elapsed > 0.4;
    if (reset || (a.x - x) ** 2 + (a.y - y) ** 2 > 0.64) {
      sample?.(a, target);
      x = a.x;
      y = a.y;
      id = a.id;
      seed = a.seed;
    }
    last = time;
    const gain = reset ? 1 : 1 - Math.exp(-elapsed * 10);
    for (let i = 0; i < 16; i++) current[i] += gain * (target[i] - current[i]);
    return C.Matrix4.fromArray(current, 0, matrix);
  };
}

// Directions are in east/north/up. Blend elevations separately from cover
// type so a roof beside a tree doesn't create a gap in the reflected skyline.
export const paintReflection = `
vec3 reflectedSky(vec3 ray,vec3 skyColor){
 vec3 modelRay=normalize(transpose(czm_normal)*ray);
 vec2 en=mat2(u_drive.xy,vec2(-u_drive.y,u_drive.x))*modelRay.xy;
 if(dot(en,en)<.0001||modelRay.z<-.08)return skyColor;
 float angle=fract(atan(en.y,en.x)/6.283185307+1.)*16.;
 int a=int(floor(angle))%16,b=(a+1)%16;
 float left=u_horizon[a/4][a%4],right=u_horizon[b/4][b%4];
 float t=smoothstep(.0,1.,fract(angle));
 float cover=mix(abs(left),abs(right),t);
 float leaf=mix(step(left,-.001),step(right,-.001),t);
 float branch=sin(31.*angle+14.*modelRay.z)*sin(57.*modelRay.z-angle*12.);
 float occluded=smoothstep(-.058,.052,cover-modelRay.z+.046*leaf*branch)
      *smoothstep(-.075,.05,modelRay.z)*smoothstep(.0,.16,cover);
 vec3 concrete=vec3(.216,.199,.175)*(.89+.11*sin(6.*angle));
 vec3 leaves=vec3(.044,.073,.036)*(.86+.22*branch);
 return mix(skyColor,mix(concrete,leaves,leaf),occluded);
}
`;
