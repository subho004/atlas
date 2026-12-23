# Final report

The largest cost was a CesiumJS bug: every character skeleton was solved once per model node each frame. Fixing it, plus smaller loop, loading and lifecycle changes, roughly halves CPU time on foot and in traffic, and turns a 21 FPS walk into 59 FPS with the CPU slowed four times. On a 20 Mbps line the first view arrives about 2.5 s sooner. Screen-space error and High/Auto shadow settings are unchanged, and the one asset change (PNG to lossless WebP) keeps every pixel.

A second round worked through the backlog: flying above the city now draws less than half the triangles with identical pixels, and images, physics and (once deployed) 3D models download smaller. See [before and after](before_after_results.md).

## Checks

- Unit tests, typecheck, lint, format and production build pass.
- `e2e/explore.sh`, `e2e/bengaluru.sh` (also with `WALK_SEAM=1`), `e2e/vegetation.sh`, `e2e/ride-hud.sh` and `e2e/traffic.sh` pass. The scripts' clicks now wait for a closed dialog to leave the page, which had made them flaky.
- Independent reviews of both rounds found defects that were fixed: five in the first; in the second, lost self-shadows on the flying character, shadow culling reading last frame's values, and a faster road lookup that did not return identical results.

## Not done

- No physical low-end device, Safari, Firefox or phone, and no 60-minute session.
- Nothing was deployed, so the Cloudflare headers are checked only locally.
- The two Python image scripts were edited but not run (Pillow is not installed).
- Splitting the regional urban tiles needs a rebuild that rewrites large binaries; see the [backlog](optimization_backlog.md).
- React render counts were not profiled.

## Next

1. Deploy, then confirm with `curl` that a `.glb` arrives with `content-encoding`.
2. Decide whether to rebuild the regional tiles with per-cell primitives.
3. Report the joint fix upstream to [issue 13563](https://github.com/CesiumGS/cesium/issues/13563), if wanted.
