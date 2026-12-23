# Assets

Tiles already use meshopt, quantisation and small shared atlases, so KTX2 has little to offer them. No asset was changed.

Open items, with savings measured from the files but not implemented:

| Item                                                                   | Saving                                         | Why not now                                                            |
| ---------------------------------------------------------------------- | ---------------------------------------------- | ---------------------------------------------------------------------- |
| Compress root `.glb` files (metro, fleet, people)                      | gzip sampling suggests about half of GLB bytes | Custom shaders read UVs and surface ids; needs visual checks per asset |
| Serve `.glb` compressed on the deployed host                           | about half of 3D transfer                      | Zone setting; check the live response first                            |
| Lossless WebP for `skyline.png`, `regional-map.png`, `fleet-views.png` | about 2.9 MB                                   | Pipeline outputs and shader data; needs pipeline change                |
| Load `regional-height.bin` (4.4 MB) after the first view               | up to about 1.8 s at 20 Mbps                   | Terrain outside HSR would be wrong until it arrives                    |
| Defer skybox, metro model and `life.json`                              | about 4 MB off the critical path               | Trains and people would appear late                                    |
