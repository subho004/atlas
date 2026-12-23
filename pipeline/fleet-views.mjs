// Bake the actual Atlas traffic meshes into a fixed-size diffuse + dye sheet.
// Z up, +Y forward. Only the uncompressed local fleet GLB layout is supported.
import { strict as assert } from "node:assert";
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import {
  fleetAsset,
  fleetKinds,
  fleetStyle,
  isAuto,
} from "../src/features/atlas/engine/living/fleet-style.ts";
import {
  cellWidth,
  cellHeight,
  overhead,
  projection,
} from "../src/features/atlas/engine/living/fleet-views.ts";

const root = new URL("../public/atlas/", import.meta.url);
const across = (overhead + 1) * cellWidth,
  down = fleetKinds.length * cellHeight;
const sheet = Buffer.alloc(across * down * 8);
const w = cellWidth * 2,
  h = cellHeight * 2;
const depth = new Float32Array(w * h);
const pixels = new Uint8ClampedArray(w * h * 7);

function geometry(kind) {
  const glb = readFileSync(new URL(fleetAsset(kind) + ".glb", root));
  const size = glb.readUInt32LE(12),
    doc = JSON.parse(glb.toString("utf8", 20, 20 + size));
  function data(id) {
    const a = doc.accessors[id],
      view = doc.bufferViews[a.bufferView];
    const Type = {
      5126: Float32Array,
      5123: Uint16Array,
      5125: Uint32Array,
      5121: Uint8Array,
    }[a.componentType];
    assert(!view.byteStride && !a.byteOffset && Type);
    return new Type(
      glb.buffer,
      glb.byteOffset + 28 + size + view.byteOffset,
      view.byteLength / Type.BYTES_PER_ELEMENT,
    );
  }
  return doc.nodes.flatMap((node) => {
    assert(!node.rotation && !node.scale && !node.matrix);
    return doc.meshes[node.mesh].primitives.map(
      ({ attributes, indices, material }) => ({
        shift: node.translation,
        points: data(attributes.POSITION),
        normals: data(attributes.NORMAL),
        colors:
          attributes.COLOR_0 === undefined ? null : data(attributes.COLOR_0),
        faces: data(indices),
        material,
      }),
    );
  });
}

// These are the same linear vertex tags used in fleet-shader.ts. Bake
// material-independent detail into RGB, leaving paint and cloth for the GPU.
function sample(part, id, auto) {
  const { colors, normals, material } = part;
  const r = colors?.[id * 4] ?? (material === 2 ? 6 : 255),
    g =
      colors?.[id * 4 + 1] ?? (material === 2 ? 13 : material === 3 ? 245 : 4),
    b =
      colors?.[id * 4 + 2] ?? (material === 2 ? 22 : material === 3 ? 183 : 2);
  const light =
    0.63 +
    0.37 * Math.max(0, normals[id * 3 + 2]) +
    0.12 * Math.abs(normals[id * 3 + 1]);
  const body = auto ? r < 9 && g > 40 && b < 31 : r > 201 && b > 201 && g < 8;
  if (body) return [0, 0, 0, 255 * light, 0, 0, 255];
  if (!auto && g > 204 && r < 5 && b < 5)
    return [0, 0, 0, 0, 255 * light, 0, 255];
  if (b > r * 2.5 && b < 33 && g < 20 && b > 12)
    return [73 * light, 103 * light, 125 * light, 0, 0, 0, 255];
  const lamp = r > 244 && g > 227 && b > 106;
  const brake =
    (auto && material === 4) || (r > 211 && r < 238 && g < 7 && b < 7);
  const shade = lamp || brake ? 1 : light;
  const srgb = (v) => 255 * (v / 255) ** (1 / 2.2) * shade;
  return [srgb(r), srgb(g), srgb(b), 0, 0, lamp ? 255 : brake ? 92 : 0, 255];
}

function fill([ax, ay, az], [bx, by, bz], [cx, cy, cz], color) {
  const ux = bx - ax,
    uy = by - ay,
    vx = cx - ax,
    vy = cy - ay,
    det = ux * vy - uy * vx;
  if (Math.abs(det) < 1e-7) return;
  const left = Math.max(0, Math.floor(Math.min(ax, bx, cx))),
    right = Math.min(w, Math.ceil(Math.max(ax, bx, cx)));
  const top = Math.max(0, Math.floor(Math.min(ay, by, cy))),
    bottom = Math.min(h, Math.ceil(Math.max(ay, by, cy)));
  for (let y = top; y < bottom; y++)
    for (let x = left; x < right; x++) {
      const px = x + 0.5 - ax,
        py = y + 0.5 - ay;
      const u = (px * vy - py * vx) / det,
        v = (py * ux - px * uy) / det;
      if (u < 0 || v < 0 || u + v > 1) continue;
      const i = y * w + x,
        z = az + u * (bz - az) + v * (cz - az);
      if (depth[i] >= z) continue;
      depth[i] = z;
      pixels.set(color, i * 7);
    }
}

function draw(kind, parts, view) {
  pixels.fill(0);
  depth.fill(-Infinity);
  const angle = (view * 2 * Math.PI) / overhead,
    c = Math.cos(angle),
    s = Math.sin(angle);
  const spec = fleetStyle(kind, 0),
    { width, height, slope } = projection(spec, view);
  for (const part of parts) {
    const { shift, points, faces } = part;
    const projected = Array.from({ length: points.length / 3 }, (_, i) => {
      const x = points[i * 3] + shift[0],
        y = points[i * 3 + 1] + shift[1],
        z = points[i * 3 + 2] + shift[2];
      const top = view === overhead,
        d = x * s + y * c;
      const side = top ? y : -x * c + y * s,
        up = top ? -x : z - spec.height * 0.5 - slope * d;
      return [
        w * (0.5 + side / width),
        h * (0.5 - up / height),
        top ? z : d + slope * z,
      ];
    });
    for (let i = 0; i < faces.length; i += 3) {
      const a = faces[i],
        b = faces[i + 1],
        c = faces[i + 2];
      fill(
        projected[a],
        projected[b],
        projected[c],
        sample(part, a, isAuto(kind)),
      );
    }
  }
}

function resolve(row, view) {
  // Average covered samples separately from coverage to avoid dark fringes.
  let coverage = 0,
    lights = 0;
  for (let y = 0; y < cellHeight; y++)
    for (let x = 0; x < cellWidth; x++) {
      const start = (y * 2 * w + x * 2) * 7;
      const base =
        ((row * cellHeight + y) * 2 * across + view * cellWidth + x) * 4;
      const mask = base + 4 * across;
      const sum = (k) =>
        pixels[start + k] +
        pixels[start + k + 7] +
        pixels[start + k + w * 7] +
        pixels[start + k + (w + 1) * 7];
      const hits = sum(6) / 255;
      coverage += hits;
      if (hits)
        for (let k = 0; k < 3; k++) {
          sheet[base + k] = Math.round(sum(k) / hits);
          sheet[mask + k] = Math.round(sum(k + 3) / hits);
        }
      sheet[base + 3] = Math.round((hits * 255) / 4);
      sheet[mask + 3] = 255;
      lights += sheet[mask + 2];
    }
  if (view === 0 || view === overhead / 2)
    assert(lights > 0, `Missing lamps on ${fleetKinds[row]} at view ${view}`);
  assert(
    coverage > w * h * 0.12 && coverage < w * h,
    `Invalid coverage at ${row}, ${view}`,
  );
}

const silhouettes = new Set();
for (const [row, kind] of fleetKinds.entries()) {
  const parts = geometry(kind);
  for (let i = 0; i <= overhead; i++) {
    draw(kind, parts, i);
    resolve(row, i);
  }
  const stride = across * cellHeight * 8;
  silhouettes.add(
    sheet.subarray(row * stride, (row + 1) * stride).toString("base64"),
  );
}
assert.equal(silhouettes.size, fleetKinds.length);
const image = execFileSync(
  "ffmpeg",
  [
    "-loglevel",
    "error",
    "-f",
    "rawvideo",
    "-pix_fmt",
    "rgba",
    "-s",
    2 * across + "x" + down,
    "-i",
    "pipe:0",
    "-frames:v",
    "1",
    "-c:v",
    "libwebp",
    "-lossless",
    "1",
    "-compression_level",
    "6",
    "-quality",
    "100",
    "-pix_fmt",
    "bgra",
    "-f",
    "webp",
    "pipe:1",
  ],
  { input: sheet, maxBuffer: sheet.length },
);
assert(image.length < 1024 * 1024);
writeFileSync(new URL("fleet-views.webp", root), image);
console.log(
  fleetKinds.length * (overhead + 1),
  "vehicle views,",
  image.length,
  "bytes",
);
