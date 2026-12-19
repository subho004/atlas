import { readFileSync } from "node:fs";
import { MeshoptDecoder } from "meshoptimizer";
import { expect, it } from "vitest";
import { displayAtlas } from "./storefront";

// Check the shader crop against the released 27th Main mesh, not a duplicate
// of the atlas generator. Each display surface has four contiguous vertices.
async function shopUvs() {
  const file = readFileSync("public/atlas/tiles/6-3-near.glb");
  const end = 20 + file.readUInt32LE(12);
  const doc: {
    meshes: { primitives: { attributes: { TEXCOORD_0?: number } }[] }[];
    accessors: { bufferView: number }[];
    bufferViews: {
      extensions: {
        EXT_meshopt_compression: {
          count: number;
          mode: string;
          byteStride: number;
          byteOffset: number;
          byteLength: number;
        };
      };
    }[];
  } = JSON.parse(file.toString("utf8", 20, end));
  const id = doc.meshes[0].primitives.find(
    (p) => p.attributes.TEXCOORD_0 !== undefined,
  )?.attributes.TEXCOORD_0;
  if (id === undefined) throw Error("No shop atlas in 27th Main tile");
  const { count, mode, byteOffset, byteLength, byteStride } =
    doc.bufferViews[doc.accessors[id].bufferView].extensions
      .EXT_meshopt_compression;
  const uv = new Float32Array(count * 2);
  const start = end + 8 + byteOffset;
  await MeshoptDecoder.ready;
  MeshoptDecoder.decodeGltfBuffer(
    new Uint8Array(uv.buffer),
    count,
    byteStride,
    file.subarray(start, start + byteLength),
    mode,
  );
  return uv;
}

it("maps all eight released categories and their four shop crops to the glazing without sampling adjacent signs or flipping merchandise", async () => {
  const uv = await shopUvs();
  const { columns, rows, borderX, borderY } = displayAtlas;
  const kinds = new Set<number>();
  for (let i = 0; i < uv.length; i += 2) {
    if (uv[i + 1] < 4 || uv[i + 1] >= 6) continue;
    const offset = Math.floor(uv[i + 1]);
    const x = Math.floor(uv[i] * columns);
    const y = Math.floor((uv[i + 1] - offset) * rows);
    kinds.add((offset - 4) * 4 + (y - 2) * 2 + x - 2);
    const left = (x + borderX) / columns,
      right = (x + 1 - borderX) / columns;
    const top = offset + (y + borderY) / rows,
      bottom = offset + (y + 1 - borderY) / rows;
    expect([...uv.subarray(i, i + 8)]).toEqual([
      left,
      bottom,
      right,
      bottom,
      right,
      top,
      left,
      top,
    ]);
    // Other hardware can insert triangles between display quads.
    i += 6;
  }
  expect([...kinds].sort()).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
});
