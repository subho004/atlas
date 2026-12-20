/** Check Atlas axis-aligned tile trees and local binary headers before static publication. */
import {
  closeSync,
  fstatSync,
  openSync,
  readFileSync,
  readSync,
} from "node:fs";
import { join } from "node:path";
import { z } from "zod";

const tile = z.object({
  boundingVolume: z.object({ box: z.array(z.number()).length(12) }),
  geometricError: z.number().nonnegative(),
  content: z.object({ uri: z.string().regex(/^[\w-]+\.glb$/) }).optional(),
  children: z.array(z.unknown()).optional(),
});

function checkFile(path: string) {
  const file = openSync(path, "r");
  try {
    const header = Buffer.alloc(12);
    if (
      readSync(file, header) !== 12 ||
      header.toString("ascii", 0, 4) !== "glTF" ||
      header.readUInt32LE(4) !== 2 ||
      header.readUInt32LE(8) !== fstatSync(file).size
    )
      throw Error("Invalid GLB header " + path);
  } finally {
    closeSync(file);
  }
}

export function validateTiles(
  dir: string,
  data: unknown = JSON.parse(readFileSync(join(dir, "tileset.json"), "utf8")),
) {
  const seen = new Set<string>();
  function visit(value: unknown, parent?: number[]) {
    const result = tile.safeParse(value);
    if (!result.success)
      throw Error("Invalid tile bounds or metadata in " + dir, {
        cause: result.error,
      });
    const {
      boundingVolume: { box },
      children,
      content,
    } = result.data;
    for (let i = 0; i < 3; i++) {
      const k = 3 + i * 4;
      if (
        box[k] <= 0 ||
        box[3 + i * 3 + ((i + 1) % 3)] !== 0 ||
        box[3 + i * 3 + ((i + 2) % 3)] !== 0 ||
        (parent && Math.abs(box[i] - parent[i]) + box[k] > parent[k] + 1e-6)
      )
        throw Error("Invalid tile bounds in " + dir);
    }
    if (content) {
      if (seen.has(content.uri)) throw Error("Duplicate tile " + content.uri);
      checkFile(join(dir, content.uri));
      seen.add(content.uri);
    } else if (!children?.length) throw Error("Missing tile content in " + dir);
    for (const child of children ?? []) visit(child, box);
  }
  visit(z.object({ root: z.unknown() }).parse(data).root);
  return seen.size;
}
