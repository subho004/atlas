# Remaining risks

See the [latest follow-up](FOLLOW_UP.md) for validation and unresolved cases after the initial audit.

- **I06**. Worst individual cold frame intervals worsened on Auto and High. The median landing and median p95 gates passed. A later Eco spot check had a 261.3 ms frame. The diagnostic retry reached 69 ms. Two later [diagnostic passes](FOLLOW_UP.md#descent) include stalls above 600 ms. Isolate CPU and GPU contributions before changing fidelity. The slowdown cannot yet be attributed to a particular subsystem.
- **I05**. Of 1,248 painted spans, 317 have only one usable approach and 44 have none under the current tests. Existing paint remains. The Hebbal grade separation and final crossing alignment are open. Do not infer a two-sided pedestrian connection from a pad.
- **I03 and I11**. A verified vehicle exit provides a clear step onto a verge. The arrow indicates a direct bearing. There is no guarantee of continuous pedestrian routing through the final parcel. A newly occupied door can require waiting, choosing another stop or exiting earlier.
- **I04 and I08**. Flat room artwork is still visible at close range. Some wide setbacks and repeated screen panels remain obvious. Height, footprint and inferred use do not establish the real identity or use of a building. A blind ten-block comparison has not been run.
- **I07**. Boot drift measurements cover the provided solver and synthetic ground. Mesh curbs and steps without corresponding collision elevations can still expose foot placement errors.
- **I09**. Canopy expansion is limited to two cells. A separate route-length traversal in each park and physical mobile memory profiling remain open. The release probe detected 10 collapsed green faces and 70 collapsed path faces after coordinate quantization. No missing path samples were observed.
- **I15**. A dark diagonal remains in the aerial HSR view. A blinded test of orientation in rain is outstanding.
- **I21**. No licensed live web broadcast is approved in the shipped FM catalogue. The map remains useful as a tuning guide. The filter cannot create new station rights.
- **I30**. Clearing browser storage erases local observations. The exported reading intentionally omits camera and location and is unsuitable as a backup for revisits.
- **I34**. The existing Nandi Hills approach ends below the summit. A complete climb cannot be validated in the current geographic release.

Each deferred work package has its own evidence requirement or dependency in the [registry](TASK_REGISTRY.md). No unsupported metro, bus, historical or commercial data was added.
