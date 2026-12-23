# Final report

The largest cost was a CesiumJS bug: every character skeleton was solved once per model node each frame. Fixing it, plus smaller loop, loading and lifecycle changes, roughly halves CPU time on foot and in traffic, and turns a 21 FPS walk into 59 FPS with the CPU slowed four times. On a 20 Mbps line the first view arrives about 2.5 s sooner. No asset, screen-space error or High/Auto shadow setting changed.

## Checks

- Unit tests, typecheck, lint, format and production build pass.
- `e2e/explore.sh`, `e2e/bengaluru.sh` (also with `WALK_SEAM=1`) pass on the new build.
- `e2e/vegetation.sh` is flaky on both builds: it clicks before a dialog has finished closing.
- An independent reviewer found five defects in the first version (preferences ignored during loading, loading frames in the first quality sample, a stalled shared request, an undestroyed tileset, a lost load deadline). All were fixed; only a test for the joint fix's model-ready path was added for them.

## Not done

- No physical low-end device, Safari, Firefox or phone.
- No 60-minute session.
- No new Web Worker, asset recompression or shadow reduction; reasons are in the [backlog](optimization_backlog.md).
- The Cloudflare export was not built or deployed, so its new header is unverified.
- React render counts were not profiled.
- The roles in the brief were covered by four investigation agents, one researcher and one reviewer, following the repository's limit of four at once. One writer made the changes.

## Next

1. Measure shadow and GPU cost on a real integrated-graphics laptop.
2. Check `.glb` compression on the deployed site, then compress the root models.
3. Report the joint fix upstream to [issue 13563](https://github.com/CesiumGS/cesium/issues/13563), if wanted.
