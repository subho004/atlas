# Architecture audit

- One `CesiumWidget` renders everything. **Atlas has no Three.js.** Rapier handles walking collision. Zustand holds HUD state.
- `engine/scene.ts` owns one `requestAnimationFrame` loop: navigation, the 20 Hz living simulation, camera, environment, layers, then `widget.render()`. The store is patched about six times a second.
- World data is static: two 3D Tiles 1.1 tilesets (HSR detail and regional), meshopt and quantised, plus per-cell gzipped obstacle and activity files.
- Characters are skinned glTF models in bounded pools (26 people, plus animals and birds). Vehicles and distant crowds are batched primitives.
- The only app worker is static place search. Cesium runs its own workers. Rapier and USB radio libraries load on demand.
- Already sound before this work: tile cache budgets, bounded model pools, fixed-step simulation with spatial hashing, abortable cell streaming, lazy heavy libraries.

Four read-only audits (frame loop and React; Cesium and GPU; assets and network; simulation and workers) fed the [backlog](optimization_backlog.md). One independent reviewer checked the final diff.
