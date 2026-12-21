# Regional streaming

The physical hierarchy uses the existing [metric projection](data.md). A 2,048 m cell key joins terrain, geometry, routes and activity. Signed indices use floor division with east and north edges exclusive. The central four cells are reserved for HSR. The urban processing envelope spans columns −16 through 15 and rows −12 through 23. This is a data crop, never a municipal or neighbourhood boundary.

The logical hierarchy groups metropolitan releases, activity corridors, named localities, blocks and individual source records. Locality names in the search release describe POIs. They do not establish polygons. A locality can overlap several cells and a cell can contain several localities. Do not infer legal boundaries from grid keys or label points.

Keep indexed place lookups independent from active geometry. The current process has separate data contracts for source records, navigable terrain, building and water obstacles, directed traffic and transit. Expanding one does not establish the others.

## References

- [Overture transportation](https://docs.overturemaps.org/guides/transportation/) provides road segments and connectors. A visual intersection alone cannot prove routing connectivity.
- [Overture buildings](https://docs.overturemaps.org/guides/buildings/) provides mapped footprints with varying attribute coverage. See [source and attribution policy](data.md).
- [Cesium 3D Tiles](https://cesium.com/learn/cesiumjs/ref-doc/Cesium3DTileset.html) provides view traversal, screen-space error and cache accounting. Keep the existing material, time and ENU transforms in both layers.

## Rebuild the urban release

Use the [pipeline environment](data.md) with the existing HSR assets. The regional cache lives under ~/.cache/atlas/regional-v1. The preview and corridor modes are incomplete inputs and must stay out of release builds.

```sh
python pipeline/regional_source.py
python pipeline/regional_terrain.py
python pipeline/regional_cover.py
python pipeline/regional_map.py --source "$HOME/.cache/atlas/regional-v1/cells"
python pipeline/regional_mesh.py --workers 4
node pipeline/mesh-compress.mjs --regions
python -m unittest discover -s pipeline -p 'regional_*test.py'
```

These steps generate the baseline. Before release, run the [regional building refresh](data.md#updating-the-regional-release) to reconcile OSM updates and apply regional satellite heights to the meshes and Walk obstacles.

The two Cesium tilesets share a local frame and material shader. Regional traversal descends through 4 by 4 clusters to additive base and detail GLBs. Meshopt compression and a shared atlas reduce transfer. The terrain grid stores signed two-centimetre units relative to HSR. Navigation samples the same diagonal as the terrain mesh. Walk lands at least two metres inside a validated regional cell. Movement then streams gzip obstacle files within a 168 m square, retaining up to four regional indices alongside HSR. Rapier rebuilds local colliders as neighbours enter and leave. A 40 cm perimeter check holds the walker at missing or unloaded edges. Failed loads can retry after five seconds on movement. Regional water follows the terrain with the same 14 cm offset as the mesh. Artificial cell cuts are excluded from shore distance, though narrow fragments and irregular banks can still change estimated depth. Where a flight would face a wall, the landing checks alternate headings for ten metres of sightline.

The regional map uses the same metre bounds as navigation. Search uses a camera-local candidate pass followed by city expansion, independent of loaded geometry. See the [road audit](road_connectivity_audit.md) for the citywide passenger graph and the distinction between passenger itineraries and local ambient traffic.

The inner release occupied columns −11 through 7 and rows −6 through 11. The next 810 cells add farm, orchard, grassland, wetland and scrub polygons. Run the commands above for a full rebuild. The incremental --outskirts option on the source compiler assumes unchanged inner data. On the life compiler it includes the former perimeter to refresh the neighbour buffers. All 1,148 regional cells now use the same field. Graph demand on residential roads scales with the total directed lane length in the buffered cell, with a lower bound for sparse lanes. Arterials and identified POIs retain their demand profiles.

## Transfer and surface rendering

The 2,049 × 2,305 signed grid uses 2 cm units to support the high ground north of the city. Each row starts with an absolute sample followed by differences. The pipeline compresses these values with gzip and retains a raw offline grid for meshing. Browser decoding restores all 9,445,890 bytes. The largest tolerated mismatch at the existing HSR seam is 1 cm.

[ESA WorldCover 2021](https://esa-worldcover.org/en/data-access) supplies a historical estimate of vegetation cover. The [compiler](../pipeline/regional_cover.py) checks the cropped Cloud Optimized GeoTIFF by digest, samples the terrain extent and reduces class weights to one 2,048 square WebP texture. It modifies the tint of regional ground and parks. It does not identify individual trees, override road geometry or establish current land use. Decoding as RGBA with mipmaps costs about 21 MiB of GPU space.

© ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium. Adapted under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

## Regional street detail

Walk and passenger views reuse the loaded obstacle geometry for street construction. The [site index](../src/features/atlas/engine/street-detail-sites.ts) partitions road axes, lots and trunks into 32 m squares. The [detail renderer](../src/features/atlas/engine/street-detail.ts) batches terrain-fitted shoulders, drains, carriageway lines, entrance projections, balconies, lamps, grass, shrubs and trees with the existing paving and foliage textures. It builds at most two chunks per frame around the viewer. The outer ring uses simpler geometry. Compact and Eco modes retain only the nearest nine chunks. Returning to Fly clears primitives. Eviction, failed landings and disposal abort the associated cell loads and release their indices.

All decorations are inferred, including their dimensions and spacing. Trees and poles participate in collision checks. Narrow projections and kerbs are visual. The source rings do not establish surveyed entrances, actual tree species, or the accessibility of pavements. HSR keeps its authored district meshes.
