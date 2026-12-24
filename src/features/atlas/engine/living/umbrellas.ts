import type { Matrix4, Primitive, Scene } from "cesium";
import type { Library } from "../environment";
import type { Actor } from "./types";
import { canopies, canopyIndex } from "./weather-wear";

const ribs = 8;
const radius = 0.52;
// Actor-local metres at the 1.755 m bind stature. The pole meets the raised
// raised hand posed in poses.ts. X is for the left and mirrors for the right.
export const grip = { x: -0.17, y: 0.27, z: 1.17 };
const rim = 1.9;
const crown = 2.08;

function mesh(C: Library, positions: number[]) {
  const values = new Float64Array(positions);
  const attributes = new C.GeometryAttributes();
  attributes.position = new C.GeometryAttribute({
    componentDatatype: C.ComponentDatatype.DOUBLE,
    componentsPerAttribute: 3,
    values,
  });
  const geometry = new C.Geometry({
    attributes,
    indices: new Uint16Array(values.length / 3).map((_, i) => i),
    primitiveType: C.PrimitiveType.TRIANGLES,
    boundingSphere: C.BoundingSphere.fromVertices(positions),
  });
  return C.GeometryPipeline.computeNormal(geometry);
}
function canopy() {
  const points: number[] = [];
  const edge = (i: number) => {
    const a = (i * 2 * Math.PI) / ribs;
    return [grip.x + radius * Math.cos(a), grip.y + radius * Math.sin(a), rim];
  };
  for (let i = 0; i < ribs; i++)
    points.push(grip.x, grip.y, crown, ...edge(i), ...edge(i + 1));
  return points;
}
function pole() {
  const points: number[] = [];
  const r = 0.012;
  for (let i = 0; i < 4; i++) {
    const [a, b] = [i, i + 1].map((n) => [
      grip.x + r * Math.cos((n * Math.PI) / 2),
      grip.y + r * Math.sin((n * Math.PI) / 2),
    ]);
    const low = grip.z - 0.06;
    points.push(...a, low, ...b, low, ...b, crown);
    points.push(...a, low, ...b, crown, ...a, crown);
  }
  return points;
}

export function umbrellas(
  C: Library,
  scene: Scene,
  frame: Matrix4,
  signal: AbortSignal,
) {
  const pool: { model: Primitive; colour: number; used: boolean }[] = [];
  const local = new C.Matrix4(),
    turn = new C.Matrix3(),
    move = new C.Cartesian3(),
    size = new C.Cartesian3();
  function create(colour: number) {
    const paint = (points: number[], css: string) =>
      new C.GeometryInstance({
        geometry: mesh(C, points),
        attributes: {
          color: C.ColorGeometryInstanceAttribute.fromColor(
            C.Color.fromCssColorString(css),
          ),
        },
      });
    const model = scene.primitives.add(
      new C.Primitive({
        geometryInstances: [
          paint(canopy(), canopies[colour]),
          paint(pole(), "#8C9096"),
        ],
        appearance: new C.PerInstanceColorAppearance({
          translucent: false,
          closed: false,
        }),
        asynchronous: false,
        allowPicking: false,
      }),
    ) as Primitive;
    const slot = { model, colour, used: false };
    pool.push(slot);
    return slot;
  }
  signal.addEventListener(
    "abort",
    () => {
      if (!scene.isDestroyed())
        for (const slot of pool) scene.primitives.remove(slot.model);
      pool.length = 0;
    },
    { once: true },
  );
  function show(
    a: Pick<Actor, "seed" | "x" | "y" | "z" | "yaw">,
    hand: -1 | 1,
    scale: number,
    build: number,
  ) {
    const colour = canopyIndex(a.seed);
    const slot =
      pool.find((p) => !p.used && p.colour === colour) ?? create(colour);
    slot.used = true;
    slot.model.show = true;
    C.Matrix4.fromRotationTranslation(
      C.Matrix3.fromRotationZ(a.yaw, turn),
      C.Cartesian3.fromElements(a.x, a.y, a.z, move),
      local,
    );
    C.Matrix4.multiplyByScale(
      local,
      C.Cartesian3.fromElements(-hand * scale * build, scale, scale, size),
      local,
    );
    C.Matrix4.multiplyTransformation(frame, local, slot.model.modelMatrix);
  }
  function begin() {
    for (const slot of pool) {
      slot.used = false;
      slot.model.show = false;
    }
  }
  return { begin, show };
}
