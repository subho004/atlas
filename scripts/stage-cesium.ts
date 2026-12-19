/** Stage Cesium's browser distribution and workers before dev and production builds. */
import { cp, mkdir } from "node:fs/promises";

// --- Config ---
const SOURCE = "node_modules/cesium/Build/Cesium";
const DEST = "public/cesium";
const ASSETS = ["Cesium.js", "Workers", "ThirdParty", "Assets", "Widgets"];

async function main() {
  const start = performance.now();
  console.info("action=cesium.stage step=start");
  await mkdir(DEST, { recursive: true });
  await cp("node_modules/cesium/LICENSE.md", DEST + "/LICENSE.md");
  await Promise.all(
    ASSETS.map((asset) =>
      cp(`${SOURCE}/${asset}`, `${DEST}/${asset}`, { recursive: true }),
    ),
  );
  console.info(
    `action=cesium.stage outcome=ok dur_ms=${Math.round(performance.now() - start)}`,
  );
}
main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
