import { strict as assert } from "node:assert";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { MeshoptEncoder, MeshoptDecoder } from "meshoptimizer";

import { pathToFileURL } from "node:url";

const stage = process.argv.indexOf("--stage");
const root =
  stage > 0
    ? pathToFileURL(process.argv[stage + 1] + "/")
    : new URL(
        process.argv.includes("--regions")
          ? "../public/atlas/regions/"
          : "../public/atlas/tiles/",
        import.meta.url,
      );
const extension = "EXT_meshopt_compression";

function verify(input, encoded, count, stride, mode) {
  const decoded = Buffer.alloc(input.length);
  MeshoptDecoder.decodeGltfBuffer(decoded, count, stride, encoded, mode);
  if (mode === "ATTRIBUTES") return assert(input.equals(decoded));
  // The triangle codec may cyclically rotate indices, preserving winding.
  for (let i = 0; i < count; i += 3) {
    const a = (k) => input.readUIntLE((i + k) * stride, stride);
    const b = (k) => decoded.readUIntLE((i + k) * stride, stride);
    assert(
      [0, 1, 2].some(
        (r) =>
          a(0) === b(r) && a(1) === b((r + 1) % 3) && a(2) === b((r + 2) % 3),
      ),
    );
  }
}

function textureName(bytes) {
  return "atlas-" + createHash("sha256").update(bytes).digest("hex") + ".png";
}

// Tile.save appends one optional PNG after all geometry. Preserve every accessor index.
function shareTexture(doc, source) {
  const image = doc.images?.[0];
  if (!image) return source;
  assert.equal(doc.images.length, 1);
  assert.equal(image.mimeType, "image/png");
  if (image.uri) {
    assert.match(image.uri, /^atlas-[a-f0-9]{64}\.png$/);
    assert.equal(
      image.uri,
      textureName(readFileSync(new URL(image.uri, root))),
    );
    return source;
  }
  assert.equal(image.bufferView, doc.bufferViews.length - 1);
  assert(doc.accessors.every((a) => a.bufferView !== image.bufferView));
  const view = doc.bufferViews.pop();
  assert.equal(view.buffer, 0);
  const size = view.byteLength + (-view.byteLength & 3);
  assert.equal(view.byteOffset + size, source.length);
  const bytes = source.subarray(
    view.byteOffset,
    view.byteOffset + view.byteLength,
  );
  assert.equal(bytes.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
  delete image.bufferView;
  image.uri = textureName(bytes);
  const path = new URL(image.uri, root);
  if (!existsSync(path)) writeFileSync(path, bytes);
  assert(readFileSync(path).equals(bytes));
  for (const buffer of doc.buffers) buffer.byteLength -= size;
  return source.subarray(0, view.byteOffset);
}

function compress(path) {
  const file = readFileSync(path);
  const end = 20 + file.readUInt32LE(12);
  const doc = JSON.parse(file.subarray(20, end).toString());
  const binary = file.subarray(end + 8);
  const source = shareTexture(doc, binary);
  if (doc.extensionsRequired.includes(extension)) {
    if (source !== binary) writeTile(path, file, end, doc, source);
    return;
  }
  const chunks = [];
  let offset = 0;
  for (const [i, view] of doc.bufferViews.entries()) {
    let block = source.subarray(
      view.byteOffset,
      view.byteOffset + view.byteLength,
    );
    const accessor = doc.accessors.find((a) => a.bufferView === i);
    if (accessor) {
      const { count } = accessor;
      const byteStride = block.length / count;
      const mode = view.target === 34963 ? "TRIANGLES" : "ATTRIBUTES";
      const encoded = MeshoptEncoder.encodeGltfBuffer(
        block,
        count,
        byteStride,
        mode,
      );
      verify(block, encoded, count, byteStride, mode);
      view.buffer = 1;
      view.extensions = {
        [extension]: {
          buffer: 0,
          byteOffset: offset,
          byteStride,
          count,
          mode,
          byteLength: encoded.length,
        },
      };
      block = encoded;
    } else view.byteOffset = offset;
    const pad = Buffer.alloc(-block.length & 3);
    chunks.push(block, pad);
    offset += block.length + pad.length;
  }
  doc.buffers.unshift({ byteLength: offset });
  doc.extensionsRequired.push(extension);
  doc.extensionsUsed.push(extension);
  writeTile(path, file, end, doc, Buffer.concat(chunks));
}

function writeTile(path, file, end, doc, bytes) {
  const offset = bytes.length;
  assert.equal(doc.buffers[0].byteLength, offset);
  const json = Buffer.from(JSON.stringify(doc));
  const padded = Buffer.concat([json, Buffer.alloc(-json.length & 3, 32)]);
  const header = file.subarray(0, 20);
  header.writeUInt32LE(28 + padded.length + offset, 8);
  header.writeUInt32LE(padded.length, 12);
  const binary = file.subarray(end, end + 8);
  binary.writeUInt32LE(offset);
  writeFileSync(path, Buffer.concat([header, padded, binary, bytes]));
}

await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
for (const name of readdirSync(root)) {
  if (name.endsWith(".glb")) compress(new URL(name, root));
}
