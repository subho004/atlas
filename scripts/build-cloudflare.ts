/** Export the client-only Atlas site after staging Cesium and search assets. */
import { execFileSync } from "node:child_process";
import {
  appendFile,
  cp,
  mkdtemp,
  readdir,
  rename,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import { join, resolve } from "node:path";
import type { NextConfig } from "next";

// --- Config ---
const CONFIG = "../next.config.ts";
const OUT = "out";
const MAX_FILES = 20_000;
const MAX_BYTES = 25 * 1024 * 1024;

async function prepare(dir: string, config: NextConfig) {
  await cp("src", join(dir, "src"), {
    recursive: true,
    // The request-dependent SQLite route cannot be prerendered.
    filter: (path) =>
      path !== join("src", "app", "api", "v1", "places", "route.ts") &&
      !path.includes(".test."),
  });
  for (const file of [
    "tsconfig.json",
    "package.json",
    "pipeline/tree-forms.json",
    "pipeline/construction-sites.json",
    "scripts/rapier-wasm-loader.cjs",
  ])
    await cp(file, join(dir, file));
  await writeFile(
    join(dir, "src/features/atlas/search/mode.ts"),
    "export const STATIC_SEARCH = true;\n",
  );
  for (const route of ["robots.ts", "sitemap.ts"]) {
    await appendFile(
      join(dir, "src/app", route),
      '\nexport const dynamic = "force-static";\n',
    );
  }
  const settings = {
    output: "export",
    devIndicators: false,
    turbopack: { ...config.turbopack, root: resolve(".") },
  };
  await writeFile(
    join(dir, "next.config.mjs"),
    "export default " + JSON.stringify(settings),
  );
}

async function headers(config: NextConfig) {
  const rules = await config.headers?.();
  if (!rules) throw Error("Missing Next headers");
  const lines = [];
  for (const { source, headers } of rules) {
    const paths =
      source === "/:path*"
        ? ["/*"]
        : source
            .match(/^\/radio\/:track\(([^)]+)\)\.mp3$/)?.[1]
            .split("|")
            .map((track) => "/radio/" + track + ".mp3");
    if (!paths) throw Error("Unmapped header rule " + source);
    for (const path of paths)
      lines.push(
        path,
        ...headers.map(({ key, value }) => "  " + key + ": " + value),
      );
  }
  lines.push(
    // Cloudflare does not compress model/gltf-binary. This type is on its
    // list, and the loaders read the bytes without looking at the type.
    "/atlas/*.glb",
    "  ! Content-Type",
    "  Content-Type: application/x-protobuf",
    // Next names these files by content, so a new release uses new paths.
    "/_next/static/*",
    "  Cache-Control: public, max-age=31536000, immutable",
    "/search-index/manifest.json",
    "  Cache-Control: no-cache",
    "/search-index/:digest/*",
    "  Cache-Control: public, max-age=31536000, immutable",
  );
  return lines.join("\n") + "\n";
}

async function check(dir: string) {
  let files = 0;
  for (const item of await readdir(dir, {
    recursive: true,
    withFileTypes: true,
  })) {
    if (item.isDirectory()) continue;
    const path = join(item.parentPath, item.name);
    if (!item.isFile() || (await stat(path)).size > MAX_BYTES)
      throw Error("Invalid Workers asset " + path);
    files++;
  }
  if (files > MAX_FILES) throw Error("Workers Free asset count exceeded");
  return files;
}

async function main() {
  const start = performance.now();
  const validator = "./validate-tiles.ts";
  const { validateTiles }: typeof import("./validate-tiles") = await import(
    validator
  );
  console.info("action=cloudflare.export step=start");
  const dir = await mkdtemp("atlas-export-");
  try {
    const config: NextConfig = (await import(CONFIG)).default;
    await prepare(dir, config);
    execFileSync(
      process.execPath,
      ["node_modules/next/dist/bin/next", "build", dir],
      {
        stdio: "inherit",
      },
    );
    const site = join(dir, OUT);
    for (const entry of await readdir("public"))
      await cp(join("public", entry), join(site, entry), {
        recursive: true,
        force: false,
        errorOnExist: true,
      });
    await cp(".atlas/search-index", join(site, "search-index"), {
      recursive: true,
      errorOnExist: true,
      force: false,
    });
    await writeFile(join(site, "_headers"), await headers(config));
    for (const layer of ["tiles", "regions"]) {
      const count = validateTiles(join(site, "atlas", layer));
      console.info(
        `action=cloudflare.export step=validate layer=${layer} tiles=${count}`,
      );
    }
    const files = await check(site);
    await rm(OUT, { recursive: true, force: true });
    await rename(site, OUT);
    console.info(
      `action=cloudflare.export outcome=ok files=${files} dur_ms=${Math.round(performance.now() - start)}`,
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
