# Assets

Tiles already use meshopt, quantisation and small shared atlases, so KTX2 has little to offer them.

## Changed

- `skyline`, `regional-map` and `fleet-views` are lossless WebP, 2.9 MB smaller. Decoded RGBA hashes match the PNGs, also after WebGL upload in Chromium. The fleet sheet baker was re-run; the two Pillow scripts were edited but not run.
- The live host sends `model/gltf-binary` uncompressed. The export now labels `/atlas/*.glb` as `application/x-protobuf`, a deliberate mislabel that Cloudflare does compress. Loaders read bytes only. Checked with `wrangler dev`; confirm with `curl` after deploying.

## Rejected

- Meshopt on the root `.glb` files: about 10% beyond gzip and nothing under Brotli, for changes to every generator.
- Deferring `regional-height.bin`, the skybox, the metro model or `life.json`: each would appear late or be wrong until loaded.
