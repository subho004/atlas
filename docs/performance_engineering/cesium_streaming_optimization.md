# Cesium streaming

- **Error and cache writes.** The loop wrote `maximumScreenSpaceError` and `cacheBytes` every second. Each write resets the error Cesium had raised to stay inside its memory budget. Both are now written only on change, and the cache split moves in 5% steps. This is verified from engine source; no overflow occurred in the benchmark, so no gain is claimed.
- **Parallel tilesets.** Both `fromUrl` calls now run together.
- **Unchanged:** screen-space error values, cache budgets, dynamic screen-space error, request settings. The same street view selected the same 25 and then 30 tiles with the same 1.4–1.5 M triangles in both builds.
- **Shadow cascades.** Flying above the city, the near cascades cover empty air but were still drawn. `engine/shadow-cull.ts` skips casters for cascades that end before any tile the camera can see. It is off while the flying character is shown, and `shadow-cull.cesium.test.ts` guards the private Cesium members it uses.
- **Open:** shadows still submit many triangles near the ground. Cesium supports one or four cascades, set at construction. Splitting the 2 km regional urban leaves would improve culling but needs a pipeline rebuild.
