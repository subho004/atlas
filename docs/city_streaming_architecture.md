# Regional streaming

The physical hierarchy uses the existing [metric projection](data.md). A 2,048 m cell key joins terrain, geometry, routes and activity. Signed indices use floor division with east and north edges exclusive. The central four cells are reserved for HSR. The urban processing envelope spans columns −11 through 7 and rows −6 through 11. This is a data crop, never a municipal or neighbourhood boundary.

The logical hierarchy groups metropolitan releases, activity corridors, named localities, blocks and individual source records. Locality names in the search release describe POIs. They do not establish polygons. A locality can overlap several cells and a cell can contain several localities. Do not infer legal boundaries from grid keys or label points.

Keep indexed place lookups independent from active geometry. The current process has separate data contracts for source records, navigable terrain, building and water obstacles, directed traffic and transit. Expanding one does not establish the others.

## References

- [Overture transportation](https://docs.overturemaps.org/guides/transportation/) provides road segments and connectors. A visual intersection alone cannot prove routing connectivity.
- [Overture buildings](https://docs.overturemaps.org/guides/buildings/) provides mapped footprints with varying attribute coverage. See [source and attribution policy](data.md).
- [Cesium 3D Tiles](https://cesium.com/learn/cesiumjs/ref-doc/Cesium3DTileset.html) provides view traversal, screen-space error and cache accounting. Keep the existing material, time and ENU transforms in both layers.
