import { profile, sprayPose } from "./botanical";
import { ground } from "./terrain";
import { readFileSync, readdirSync } from "node:fs";
import { MeshoptDecoder } from "meshoptimizer";
import { it, expect } from "vitest";

const folder = "public/atlas/tiles/";
type Geometry = {
  nodes: { translation: number[]; scale: number[] }[];
  meshes: {
    primitives: {
      attributes: { POSITION: number; COLOR_0: number; TEXCOORD_0?: number };
      indices: number;
    }[];
  }[];
  accessors: { bufferView: number; count: number }[];
  bufferViews: {
    extensions: {
      EXT_meshopt_compression: {
        byteLength: number;
        byteOffset: number;
        byteStride: number;
        count: number;
        mode: string;
      };
    };
  }[];
};

function tile(name: string) {
  const data = readFileSync(folder + name);
  const end = 20 + data.readUInt32LE(12);
  const model: Geometry = JSON.parse(data.toString("utf8", 20, end));
  function decode(id: number) {
    const { count, mode, byteOffset, byteLength, byteStride } =
      model.bufferViews[model.accessors[id].bufferView].extensions
        .EXT_meshopt_compression;
    const start = end + 8 + byteOffset;
    const bytes = new Uint8Array(count * byteStride);
    MeshoptDecoder.decodeGltfBuffer(
      bytes,
      count,
      byteStride,
      data.subarray(start, start + byteLength),
      mode,
    );
    return bytes;
  }
  return { model, decode };
}

it("preserves a common surface ID across both triangles of every released wall", async () => {
  await MeshoptDecoder.ready;
  let walls = 0;
  for (const name of readdirSync(folder).filter((n) =>
    /^\d+-\d+\.glb$/.test(n),
  )) {
    const { model, decode } = tile(name);
    for (const { attributes, indices } of model.meshes[0].primitives) {
      if (attributes.TEXCOORD_0 === undefined) continue;
      const bytes = decode(indices);
      const length = model.accessors[indices].count;
      const ids =
        bytes.length === 2 * length
          ? new Uint16Array(bytes.buffer)
          : new Uint32Array(bytes.buffer);
      expect(ids.length).toBe(model.accessors[attributes.POSITION].count * 1.5);
      for (let i = 0; i < ids.length; i++) {
        if (ids[i] >>> 2 !== Math.floor(i / 6))
          throw Error(name + " mixed wall at " + i);
      }
      walls += length / 6;
    }
  }
  expect(walls).toBe(94525);
});

it("reserves byte colour 5/4/4 for paired cables with identical three-vertex joins", async () => {
  await MeshoptDecoder.ready;
  let spans = 0;
  for (const name of readdirSync(folder).filter((n) => n.endsWith(".glb"))) {
    const { model, decode } = tile(name);
    for (const { attributes } of model.meshes[0].primitives) {
      const c = decode(attributes.COLOR_0);
      const wire = (i: number) =>
        c[i * 4] === 5 && c[i * 4 + 1] === 4 && c[i * 4 + 2] === 4;
      let xyz: Int16Array | undefined;
      for (let i = 0; i < c.length / 4; i++) {
        if (!wire(i)) continue;
        if (!name.endsWith("-detail.glb") || i % 6 !== 0)
          throw Error("Unexpected cable tag in " + name);
        xyz ??= new Int16Array(decode(attributes.POSITION).buffer);
        // Two cables, four chords apiece. Each ring has two upper
        // shoulders and one lower vertex, all displaced as a unit per role.
        for (let j = 0; j < 48; j += 3) {
          const k = (i + j) * 4;
          if (
            !wire(i + j) ||
            !wire(i + j + 1) ||
            !wire(i + j + 2) ||
            xyz[k + 1] !== xyz[k + 5] ||
            xyz[k + 9] > xyz[k + 1]
          )
            throw Error("Malformed section " + name + " at " + k);
          if (j % 6 === 0 && j % 24 !== 0) {
            for (let a = 0; a < 12; a++)
              if (xyz[k + a] !== xyz[k + a - 12])
                throw Error("Open cable joint " + name + " at " + k);
          }
        }
        i += 47;
        spans++;
      }
    }
  }
  expect(spans).toBe(3523);
});

it("places every primary leaf spray within 6 cm of a wooden tip in the distant tiles", async () => {
  await MeshoptDecoder.ready;
  const trunks: number[][] = JSON.parse(
    readFileSync(folder + "trees.json", "utf8"),
  );
  const sizes = readFileSync("public/atlas/sizes.bin");
  const grid: number[][] = JSON.parse(
    readFileSync("public/atlas/data.json", "utf8"),
  ).ground;
  const tips = new Map<number, number[]>();
  const bin = (x: number, y: number) => Math.floor(x) * 8192 + Math.floor(y);
  const forms = new Set<string>();
  let count = 0;
  for (const [i, [x, y]] of trunks.entries()) {
    const tree = profile(x, y);
    forms.add(tree.habit.name);
    const z = ground(grid, x, y);
    for (let j = 1; j <= tree.habit.lobes.length; j++) {
      const p = sprayPose(
        x,
        y,
        sizes[i * 2] / 20,
        sizes[i * 2 + 1] / 20,
        j,
        tree,
      );
      const key = bin(p.x, p.y);
      const list = tips.get(key) ?? [];
      list.push(p.x, p.y, p.z + z);
      tips.set(key, list);
      count++;
    }
  }
  for (const name of readdirSync(folder).filter((n) =>
    /^\d+-\d+\.glb$/.test(n),
  )) {
    const { model, decode } = tile(name);
    const { translation, scale } = model.nodes[0];
    const { attributes } = model.meshes[0].primitives[0];
    const colors = decode(attributes.COLOR_0);
    const pos = new Int16Array(decode(attributes.POSITION).buffer);
    for (let i = 0; i < colors.length / 4; i++) {
      if (
        colors[4 * i + 1] !== 0 ||
        colors[4 * i] <= 8 ||
        colors[4 * i + 2] <= 1
      )
        continue;
      const x = translation[0] + pos[i * 4] * scale[0],
        y = -translation[2] - pos[i * 4 + 2] * scale[2],
        z = translation[1] + pos[i * 4 + 1] * scale[1];
      for (let u = Math.floor(x - 0.06); u <= x + 0.06; u++)
        for (let v = Math.floor(y - 0.06); v <= y + 0.06; v++) {
          const key = bin(u, v),
            list = tips.get(key);
          if (!list) continue;
          for (let k = list.length - 3; k >= 0; k -= 3) {
            if (
              (list[k] - x) ** 2 +
                (list[k + 1] - y) ** 2 +
                (list[k + 2] - z) ** 2 <
              0.06 ** 2
            )
              list.splice(k, 3);
          }
          if (!list.length) tips.delete(key);
        }
    }
  }
  expect(forms.size).toBe(6);
  expect(count).toBeGreaterThan(100000);
  expect(tips.size).toBe(0);
});

it("keeps bark triangles open after tile quantisation, including thin twigs", async () => {
  await MeshoptDecoder.ready;
  const defects: string[] = [];
  for (const name of readdirSync(folder).filter((n) =>
    /^\d+-\d+(-detail)?\.glb$/.test(n),
  )) {
    const { model, decode } = tile(name);
    const { attributes, indices } = model.meshes[0].primitives[0];
    const buffer = decode(indices);
    const ids =
      buffer.length === model.accessors[indices].count * 2
        ? new Uint16Array(buffer.buffer)
        : new Uint32Array(buffer.buffer);
    const c = decode(attributes.COLOR_0);
    const p = new Int16Array(decode(attributes.POSITION).buffer);
    function wood(i: number) {
      return c[i + 1] === 0 && c[i] > 8 && c[i + 2] > 1;
    }
    for (let j = 0; j < ids.length; j += 3) {
      const a = 4 * ids[j],
        b = 4 * ids[j + 1],
        d = 4 * ids[j + 2];
      if (!wood(a)) continue;
      const x = p[b] - p[a],
        y = p[b + 1] - p[a + 1],
        z = p[b + 2] - p[a + 2];
      const u = p[d] - p[a],
        v = p[d + 1] - p[a + 1],
        w = p[d + 2] - p[a + 2];
      if (
        !wood(b) ||
        !wood(d) ||
        (y * w === z * v && z * u === x * w && x * v === y * u)
      )
        defects.push(name + " #" + j / 3);
    }
  }
  expect(defects).toEqual([]);
});
