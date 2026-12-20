# Regional streaming

The physical hierarchy uses the existing [metric projection](data.md). A 2,048 m cell key joins terrain, geometry, routes and activity. Signed indices use floor division with east and north edges exclusive. The central four cells are reserved for HSR. The urban processing envelope spans columns −11 through 7 and rows −6 through 11. This is a data crop, never a municipal or neighbourhood boundary.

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
python pipeline/regional_map.py --source "$HOME/.cache/atlas/regional-v1/cells"
python pipeline/regional_mesh.py --workers 4
node pipeline/mesh-compress.mjs --regions
python -m unittest discover -s pipeline -p 'regional_*test.py'
```

The two Cesium tilesets share a local frame and material shader. Regional traversal descends through 4 by 4 clusters to additive base and detail GLBs. Meshopt compression and a shared atlas reduce transfer. The terrain grid stores signed centimetres relative to HSR. Navigation samples the same diagonal as the terrain mesh. At regional Walk entry only the requested cell's gzip obstacle file is decoded and indexed. A two metre inset keeps the capsule inside validated space. Switch to Fly to cross a cell boundary. Where a flight would face a wall, the landing checks alternate headings for ten metres of sightline.

The regional map uses the same metre bounds as navigation. Search uses a camera-local candidate pass followed by city expansion, independent of loaded geometry. See the [road audit](road_connectivity_audit.md) for why the district auto network remains isolated.
