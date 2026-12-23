import { preload } from "react-dom";
import { Explorer } from "@/features/atlas/components/explorer";
import { pageMetadata, PageSchema } from "./site";
import { asset } from "@/lib/assets";

export const metadata = pageMetadata("/");

// The 3D view needs these as soon as Cesium has run. Asking now lets them
// download beside the engine instead of after it.
const firstView = [
  "/atlas/data.json",
  "/atlas/tiles/trees.json",
  "/atlas/sizes.bin",
  "/atlas/tiles/poles.json",
  "/atlas/tiles/fixtures.json",
  "/atlas/regional-height.bin",
  "/atlas/tiles/tileset.json",
  "/atlas/regions/tileset.json",
];

export default function Home() {
  for (const url of firstView)
    preload(asset(url), { as: "fetch", crossOrigin: "anonymous" });
  return (
    <>
      <PageSchema path="/" />
      <Explorer />
    </>
  );
}
