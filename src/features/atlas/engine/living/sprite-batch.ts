import type { Material, Matrix4, Scene } from "cesium";
import type { Library } from "../environment";
function quad(C: Library) {
  const attributes = new C.GeometryAttributes();
  attributes.position = new C.GeometryAttribute({
    componentDatatype: C.ComponentDatatype.DOUBLE,
    componentsPerAttribute: 3,
    values: new Float64Array(12),
  });
  attributes.st = new C.GeometryAttribute({
    componentDatatype: C.ComponentDatatype.FLOAT,
    componentsPerAttribute: 2,
    values: new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]),
  });
  return new C.Geometry({
    attributes,
    indices: new Uint16Array([0, 1, 2, 2, 1, 3]),
    primitiveType: C.PrimitiveType.TRIANGLES,
    boundingSphere: new C.BoundingSphere(C.Cartesian3.ZERO, 4500),
  });
}

function instance(C: Library, id: number, fields: Record<string, number>) {
  const field = (length = 3) =>
    new C.GeometryInstanceAttribute({
      componentDatatype: C.ComponentDatatype.FLOAT,
      componentsPerAttribute: length,
      value: Array.from({ length }, () => 0),
    });
  return new C.GeometryInstance({
    geometry: quad(C),
    id,
    attributes: {
      centerLocal: field(),
      layoutPose: field(4),
      ...Object.fromEntries(
        Object.entries(fields).map(([name, size]) => [name, field(size)]),
      ),
    },
  });
}

type Sheet = {
  capacity: number;
  fields: Record<string, number>;
  material: Material;
  vertexShaderSource: string;
  fragmentShaderSource: string;
};
export function spriteBatch(
  C: Library,
  scene: Scene,
  frame: Matrix4,
  signal: AbortSignal,
  options: Sheet,
) {
  const {
    capacity,
    fields,
    material,
    vertexShaderSource,
    fragmentShaderSource,
  } = options;
  const batch = new C.Primitive({
    geometryInstances: Array.from({ length: capacity }, (_, i) =>
      instance(C, i, fields),
    ),
    appearance: new C.Appearance({
      material,
      vertexShaderSource,
      fragmentShaderSource,
      translucent: false,
      renderState: {
        depthTest: { enabled: true },
        blending: C.BlendingState.ALPHA_BLEND,
      },
    }),
    modelMatrix: frame,
    asynchronous: false,
    allowPicking: false,
    compressVertices: false,
  });
  scene.primitives.add(batch);
  signal.addEventListener(
    "abort",
    () => {
      if (!scene.isDestroyed()) scene.primitives.remove(batch);
      if (!material.isDestroyed()) material.destroy();
    },
    { once: true },
  );
  return batch;
}
