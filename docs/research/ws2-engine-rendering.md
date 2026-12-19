# WS2: 3D engine and rendering

- Local transcript: `raw/ws2-engine-rendering.jsonl`
- Tool calls made: 60

## Brief given to the agent

You are workstream WS2 (3D engine and rendering) for Project Atlas: a lightweight, visually excellent, browser-based 3D recreation of Bengaluru (start: HSR Layout, roughly 10 km2; expand city-wide later), running on low-end mobile through high-end desktop. Two modes: aerial flight and first-person walking (1.7 m eye height). Frontend is Next.js 16 (App Router, Turbopack) + React 19 + TypeScript; before making Next.js claims read the docs bundled at ./node_modules/next/dist/docs/ (e.g. app/getting-started/server-and-client-components.md, guides/lazy-loading.md). The user's initial preference was CesiumJS + Three.js + Rapier + 3D Tiles/GLB, but those are preferences to TEST, especially whether running Cesium and Three together is justified versus one engine. Today is 2026-12-17; record access dates and versions (latest releases matter; check real current versions and changelogs). Research only: write no files, install nothing.

Use WebSearch and WebFetch extensively; prefer official docs, GitHub source/issues, benchmarks, engineering blogs. VERIFIED = you fetched and read the page. Direct URLs only.

Questions (not yours: simulation maths, compression budgets, tile server):

1. Compare CesiumJS, Three.js (+ NASA-AMMOS/3d-tiles-renderer), React Three Fiber, Babylon.js, deck.gl/MapLibre/others: minified+gzipped bundle size (cite how measured), floating-origin/large-world precision, 3D Tiles support, glTF/KTX2/meshopt/Draco support, maintenance activity, licence, WebGPU support.
2. Can Cesium and Three share one canvas/context? Evidence of cost and complexity (two loops, depth, camera sync, known projects/issues). Verdict on combo vs single engine for a ~10 km2 bounded city that expands. Test the hypothesis: single Three.js on a local projected frame (e.g. ENU/UTM origin) + 3d-tiles-renderer.
3. WebGPU status in Chrome/Safari/Firefox/Android late 2026 (caniuse/MDN/webgpureport); three.js WebGPURenderer/TSL maturity vs WebGL2; fallback policy.
4. City-scale shadows: cascaded shadow maps vs baked AO vs cheap alternatives; mobile cost.
5. Water: planar reflection vs SSR vs cube probe; wave animation techniques; lake rendering cost.
6. Sky/atmosphere/clouds: analytic sky, precomputed atmospheric scattering (e.g. takram three-geospatial, Bruneton), raymarched vs billboard clouds; mobile cost; licences.
7. LOD and culling with 3D Tiles (SSE, tile refinement, instancing, impostors); how many draw calls are realistic.
8. Next.js integration: client-only leaf, next/dynamic ssr:false, Turbopack handling of WASM/workers/static assets, Cesium static-asset config if Cesium survives.
9. Ground-level first-person look at 1.7 m: what makes a procedurally extruded city look good (AO, trim sheets, fog, grading) with examples.
10. Post-processing/tone mapping options and their mobile cost.

Deliverable (cap ~1,800 words, <= ~45 notes). Each note:
[WS2-nn] CLAIM / EVIDENCE: direct URL (accessed date; version) / STATUS: VERIFIED|UNVERIFIED|ASSUMPTION / LICENCE: SPDX or terms / IMPACT: MVP|Future
End with: Recommendation (ranked, with kill criterion), a comparison table, Rejected alternatives, Gaps/unknowns, Handoffs. Do not present memory as fact.

## Final report (verbatim)

WS2 REPORT (3D engine and rendering). Access date for all items: 2026-12-17. Nothing was written or installed.

RECOMMENDATION (ranked)

1. Single engine: Three.js r187 (0.187.0), with 3d-tiles-renderer 0.5.5 on a local ENU frame (one projected origin for the whole HSR area). Start with WebGLRenderer. Do not run Cesium alongside it.
   - Kill criterion: drop to a Cesium-first design only if, in a 2-week spike, 3d-tiles-renderer cannot stream and refine the real tileset at 30 fps on a mid-tier Android phone, or the city needs true globe-scale rendering (flight above city scale, multi-city) in the MVP. Neither is in scope for a bounded ~10 km2 city.
2. Add a WebGPURenderer path later, behind a flag, using the renderer's WebGL2 fallback. Promote it only if a benchmark on the real scene shows a win, because see [WS2-09] and [WS2-10].
3. Use R3F only for UI and state. Keep the render loop and tile streaming imperative, in one client-only leaf.

NOTES

[WS2-01] CLAIM: Current versions are three 0.187.0, 3d-tiles-renderer 0.5.5, @react-three/fiber 9.8.2, cesium 1.148.1, @babylonjs/core 9.40.0, maplibre-gl 6.22.0, @deck.gl/core 9.4.2.
EVIDENCE: https://registry.npmjs.org/three/latest, https://registry.npmjs.org/3d-tiles-renderer/latest, https://registry.npmjs.org/@react-three/fiber/latest, https://registry.npmjs.org/cesium/latest, https://registry.npmjs.org/@babylonjs/core/latest, https://registry.npmjs.org/maplibre-gl/latest, https://registry.npmjs.org/@deck.gl/core/latest (2026-12-17)
STATUS: VERIFIED
LICENCE: three MIT; 3d-tiles-renderer Apache-2.0; R3F MIT; cesium Apache-2.0; Babylon Apache-2.0; maplibre-gl BSD-3-Clause; deck.gl MIT
IMPACT: MVP

[WS2-02] CLAIM: Three.js r187 was published 2026-10-30 and Cesium 1.148.1 on 2026-12-02. Both projects are actively maintained.
EVIDENCE: https://api.github.com/repos/mrdoob/three.js/releases/latest, https://api.github.com/repos/CesiumGS/cesium/releases/latest (2026-12-17)
STATUS: VERIFIED
LICENCE: MIT / Apache-2.0
IMPACT: MVP

[WS2-03] CLAIM: Bundle sizes (measured by the tool noted on each line, not by me):

- three 0.187.0 full main bundle is 742 KB minified and 186 KB gzip (bundlephobia API).
- A tree-shaken minimal scene (WebGLRenderer, Scene, PerspectiveCamera, Mesh, BoxGeometry, MeshStandardMaterial) is 134 KB gzip (bundlejs.com). This is the more realistic baseline. It excludes 3d-tiles-renderer and loaders.
- @react-three/fiber 9.8.2 adds 57.7 KB gzip.
- @babylonjs/core 9.40.0 is 8.5 MB minified and 1.9 MB gzip for the whole package. It is tree-shakeable, so this is an upper bound.
- maplibre-gl 6.22.0 is 307 KB gzip.
- Cesium: no current figure obtained (bundlephobia returned 429). Old community numbers were about 513 to 745 KB gzip for 2.8 MB-class builds, and the npm package is 81 MB unpacked.
  EVIDENCE: https://bundlephobia.com/api/size?package=three@0.187.0, https://deno.bundlejs.com/?q=three@0.187.0 (treeshake), https://bundlephobia.com/api/size?package=@react-three/fiber@9.8.2, https://bundlephobia.com/api/size?package=@babylonjs/core@9.40.0, https://bundlephobia.com/api/size?package=maplibre-gl@6.22.0, https://community.cesium.com/t/large-bundle-size/10724 (all 2026-12-17)
  STATUS: VERIFIED for three, R3F, Babylon and maplibre; UNVERIFIED for current Cesium and deck.gl
  LICENCE: see WS2-01
  IMPACT: MVP

[WS2-04] CLAIM: Cesium needs four directories (Workers, ThirdParty, Assets, Widgets) served as static files, plus `window.CESIUM_BASE_URL` set before import. In Next.js that means copying them to /public and importing only from a client-only leaf.
EVIDENCE: https://cesium.com/learn/cesiumjs-learn/cesiumjs-quickstart/ (2026-12-17; 1.148.1)
STATUS: VERIFIED
LICENCE: Apache-2.0
IMPACT: Future (only if Cesium survives)

[WS2-05] CLAIM: 3d-tiles-renderer supports "most of the 3D Tiles spec with a few exceptions". It has plugins for Three.js, Babylon.js and PlayCanvas, and for Google/Cesium-style sources, quantized mesh, TMS/XYZ, WMTS, GeoJSON and vector tiles. Its peer dependency is three >=0.167 (optional), so it works with r187. It also has an R3F binding.
EVIDENCE: https://unpkg.com/3d-tiles-renderer@0.5.5/README.md, https://registry.npmjs.org/3d-tiles-renderer/latest (2026-12-17; 0.5.5)
STATUS: VERIFIED for plugins and peers. UNVERIFIED for the exact list of unimplemented features and for KTX2/meshopt/Draco inside tiles. Three's GLTFLoader decoders (Draco, KTX2, meshopt) should work via the tile loader, but I did not fetch the page that confirms it.
LICENCE: Apache-2.0, plus a Caltech/JPL name-endorsement restriction
IMPACT: MVP

[WS2-06] CLAIM: Large-world precision with 3d-tiles-renderer. A ReorientationPlugin recentres a tileset at the origin from lat/lon/height and reorients the up axis to three.js +Y, so the whole scene is rendered in a local frame. This supports the hypothesis of a single Three.js on a local frame. For a ~10 km extent, float32 is adequate near the origin. I found no source describing precision problems at 10 km, and I did not test this.
EVIDENCE: https://app.unpkg.com/3d-tiles-renderer@0.5.0/files/src/three/plugins/ReorientationPlugin.js (2026-12-17; 0.5.0, not 0.5.5)
STATUS: VERIFIED for plugin behaviour; ASSUMPTION for the "10 km is fine" claim
LICENCE: Apache-2.0
IMPACT: MVP

[WS2-07] CLAIM: Cesium handles precision internally with relative-to-center rendering (RTC, using CESIUM_RTC) and relative-to-eye encoding, plus multi-frustum/logarithmic depth. Sending raw ECEF coordinates to the GPU causes jitter, so a local frame near the camera is the fix. This is the same idea as the local-ENU hypothesis, but Cesium does it for the entire globe.
EVIDENCE: https://community.cesium.com/t/3dtile-jittery-behavior-in-cesiumjs/22673, https://cesium.com/blog/2018/05/24/logarithmic-depth/ (2026-12-17)
STATUS: UNVERIFIED (from search snippets; I did not fetch the pages)
LICENCE: Apache-2.0
IMPACT: MVP

[WS2-08] CLAIM: Babylon has a built-in floating origin (`floatingOriginMode` and `useLargeWorldRendering`), which is the strongest built-in answer to large-world precision among the candidates. The page I read describes the older manual approach, so the flag usage is not confirmed.
EVIDENCE: https://doc.babylonjs.com/features/featuresDeepDive/scene/floating_origin (2026-12-17)
STATUS: VERIFIED that the flags exist (the page mentions them); usage details UNVERIFIED
LICENCE: Apache-2.0
IMPACT: Future

[WS2-09] CLAIM: Sharing one Cesium and Three canvas is possible but unsupported.

- Cesium has to render first.
- State must be reset between engines (Babylon-side `wipeCaches`, `gl.frontFace` fix, Three `resetState()`).
- Depth is the hard part, because Cesium uses multiple frustums. Community workarounds copy Cesium's depth texture into the shared depth buffer, and one report says this fails for top-down views. No Cesium staff replied in the thread.
- Cesium's own sample uses two stacked canvases and copies Cesium's view and inverse-view matrices into the Three camera. Its far plane is 10,000 km, which is a poor depth range for a street-level scene.
  EVIDENCE: https://community.cesium.com/t/integrate-cesiumjs-with-other-webgl-renderers-into-same-canvas/32080 (threads dated 2024-05 to 2025-12), https://cesium.com/blog/2017/10/23/integrating-cesium-with-threejs/ (2017), https://threejs.org/docs/pages/WebGLRenderer.html.md (resetState)
  STATUS: VERIFIED (the thread uses Babylon, not Three, but the mechanism is identical)
  LICENCE: n/a
  IMPACT: MVP (it drives the engine decision)

[WS2-10] CLAIM: Cesium has no WebGPU support, and I found no roadmap. A Cesium forum reply says "Not yet, but we have our eye on it", and Cesium's 2025 roadmap post does not mention it. Only Cesium for Unity (the separate Unity product) has an experimental WebGPU deployment (blog dated 2026-03-16).
EVIDENCE: https://community.cesium.com/t/is-there-a-plan-to-support-webgpu/23381, https://cesium.com/blog/2026/03/16/introducing-cesium-for-unity-web/ (2026-12-17)
STATUS: UNVERIFIED (snippet only; I could not open the GitHub issue)
LICENCE: n/a
IMPACT: Future

[WS2-11] CLAIM: WebGPU status, late 2026.

- caniuse global support is 88.46% (86.74% full plus 1.72% partial).
- Chrome and Edge 113 and later work on desktop. Chrome for Android works (121+ on Android 12+ with ARM/Qualcomm/Intel GPUs, 139+ for Imagination on Android 16+).
- Safari 26 and later work on macOS and iOS.
- Firefox has it on Windows (141) and Apple Silicon macOS (145 on macOS 26+, 147 on all macOS versions). Firefox Linux is Nightly only, and Firefox Android is behind a flag.
- Samsung Xclipse and other Android GPUs are marked TBD.
  EVIDENCE: https://caniuse.com/webgpu, https://github.com/gpuweb/gpuweb/wiki/Implementation-Status (edited 2026-10-02) (2026-12-17)
  STATUS: VERIFIED. The caniuse figure may include unlisted nuances.
  LICENCE: n/a
  IMPACT: MVP

[WS2-12] CLAIM: three.js WebGPURenderer is described by its own manual as "still experimental". It falls back to WebGL2 automatically, and `forceWebGL` forces the fallback.

- Unsupported on it: ShaderMaterial, onBeforeCompile and EffectComposer. Custom shaders must be rewritten in TSL.
- A May 2026 forum report (r183, Chrome 148) measured about 2.2x the CPU cost per frame and 5 to 10x slower first frame than WebGLRenderer on 4,000 meshes. It was a single user report on a CAD-style scene. A maintainer reply was not shown.
- WebGLRenderer is "still maintained", but no major new features are planned for it.
  EVIDENCE: https://threejs.org/manual/pages/webgpurenderer, https://discourse.threejs.org/t/webgpurenderer-2x-slower-cpu-and-5-10x-slower-first-frame-than-webglrenderer-on-many-mesh-scenes-r183-same-on-both-backends/91904 (2026-12-17; r183 to r187)
  STATUS: VERIFIED
  LICENCE: MIT
  IMPACT: MVP (fallback policy: WebGL2 first, WebGPU opt-in)

[WS2-13] CLAIM: WebGPU-only new work in r187. The r187 release notes list new TSL/WebGPU post-processing nodes (GTAONode, SSRNode, SSGINode, TemporalReprojectNode), TileShadowNode, ShadowNode fixes and meshlet/visibility-buffer drawing pipelines. A WebGL fallback and `WebGLRenderer.setEffects()` exist, but the new nodes target the node renderer.
EVIDENCE: https://github.com/mrdoob/three.js/releases/tag/r187 (2026-12-17)
STATUS: VERIFIED
LICENCE: MIT
IMPACT: Future

[WS2-14] CLAIM: Shadows.

- CSMShadowNode is WebGPURenderer-only. The WebGLRenderer path uses the separate `CSM` addon.
- TileShadowNode splits one shadow map into tiles. It is an addon and does not support VSM.
- Forum anecdotes put CSM cost at roughly +50% frame time, but that is not a benchmark.
- Practical plan: bake AO and sun shading into building vertex or texture data (static city), use one small PCF shadow map around the player (the walking mode), and use CSM only on high tiers.
  EVIDENCE: https://threejs.org/docs/pages/CSMShadowNode.html.md, https://threejs.org/docs/pages/TileShadowNode.html.md, https://discourse.threejs.org/t/what-are-your-best-practices-for-keeping-three-js-scenes-performant-on-mobile-devices/95775 (search snippet) (2026-12-17; r187)
  STATUS: VERIFIED for APIs; UNVERIFIED for mobile cost numbers
  LICENCE: MIT
  IMPACT: MVP

[WS2-15] CLAIM: Water. Three.js has Reflector, Refractor and Water examples, whose render-target size is configurable. A forum user reported that shrinking the Water target to 20% did not improve FPS, so the bottleneck may be elsewhere.

- Refractor works only with WebGLRenderer. On WebGPURenderer use viewportSharedTexture.
- Planar reflection re-renders the scene (cost roughly one extra pass). For a few lakes, the cheapest option is a fake: a baked or static sky cube probe plus fresnel and scrolling normal maps. Planar reflection should be a high-tier option only. SSR is WebGPU-oriented (SSRNode) and costly on mobile.
  EVIDENCE: https://threejs.org/docs/pages/Reflector.html, https://discourse.threejs.org/t/set-pixel-ratio-on-render-target-of-water-example-to-improve-performance/67150 (2026-12-17)
  STATUS: UNVERIFIED (snippets; no measured mobile figures found)
  LICENCE: MIT
  IMPACT: MVP

[WS2-16] CLAIM: Sky and clouds. takram three-geospatial is MIT, with packages atmosphere (Beta), clouds (Beta), core (Alpha) and effects (Alpha). Its README WebGPU table says atmosphere and core are Done and clouds are Work in progress. Its README says the WebGPU API "will be incompatible with the current one". The clouds README calls them "not a lightweight effect". Its numbers (v0.0.1, so old) are iPhone 13 Low preset 36-53 fps at 780x1326 and an iPad Pro M4 Medium 60 fps. It suggests a skybox if Low still misses the target.

- Cheap alternative: analytic sky shader (Preetham/Hosek-Wilkie style) plus a few billboard clouds. Precomputed Bruneton scattering gives better results at the cost of LUT memory.
  EVIDENCE: https://github.com/takram-design-engineering/three-geospatial, https://github.com/takram-design-engineering/three-geospatial/blob/main/packages/clouds/README.md (2026-12-17)
  STATUS: VERIFIED for the takram claims; UNVERIFIED for the analytic-sky options (from general knowledge)
  LICENCE: MIT
  IMPACT: MVP (sky), Future (volumetric clouds)

[WS2-17] CLAIM: AO and post-processing. N8AO documents a half-resolution mode (claimed 2x to 4x speedup) and a Performance preset (8 AO samples) labelled for mobile. No iPhone benchmarks exist in what I found. three r187 supports toneMapping values including AgX, Neutral, ACES and Custom. HDR output needs `outputBufferType: HalfFloatType`, which costs bandwidth on mobile.

- Tone mapping on its own (done in the material shader) is nearly free.
- Bloom, SSAO and SSR are the expensive ones on mobile.
  EVIDENCE: https://github.com/N8python/n8ao, https://threejs.org/docs/pages/WebGLRenderer.html.md (2026-12-17; r187)
  STATUS: VERIFIED for API facts; UNVERIFIED for mobile cost
  LICENCE: N8AO is MIT (UNVERIFIED), three is MIT
  IMPACT: MVP

[WS2-18] CLAIM: WebGLRenderer offers `reversedDepthBuffer` (needs EXT_clip_control). The docs call it "more faster and accurate" than logarithmicDepthBuffer, which disables early-Z. For a city of ~10 km plus aerial views, use reversed depth, or a tight near/far range, instead of the log depth buffer.
EVIDENCE: https://threejs.org/docs/pages/WebGLRenderer.html.md (2026-12-17; r187)
STATUS: VERIFIED
LICENCE: MIT
IMPACT: MVP

[WS2-19] CLAIM: Next.js integration.

- Put the engine in a `'use client'` leaf. `next/dynamic` with `ssr: false` is allowed only inside Client Components, and it errors in Server Components.
- Turbopack bundles `new Worker(new URL('./w.js', import.meta.url))` and `new URL()` assets, and offers `turbopackIgnore` to opt out.
- Turbopack rules support a `wasm` module type.
- Cesium's static-asset copy step is the only extra config.
  EVIDENCE: ./node_modules/next/dist/docs/app/guides/lazy-loading.md, ./node_modules/next/dist/docs/app/api-reference/config/next-config-js/turbopack.md (2026-12-17; next 16.5.3, React 19.3.1)
  STATUS: VERIFIED. R3F 9.8.2 peer range is react >=19 <19.4 and fits.
  LICENCE: MIT
  IMPACT: MVP

[WS2-20] CLAIM: deck.gl's own WebGPU guide says support is work in progress and not production ready. It is a 2D/data-viz engine (MapLibre-based), a weak fit for a walkable 3D city and 3D Tiles streaming. Babylon is a viable single-engine alternative with WebGPU and floating origin, but it is far heavier (see WS2-03), and its WebGPU/3D Tiles support was not independently verified.
EVIDENCE: https://deck.gl/docs/developer-guide/webgpu (search snippet) (2026-12-17; deck.gl 9.4.2)
STATUS: UNVERIFIED
LICENCE: MIT
IMPACT: Future

[WS2-21] CLAIM: Ground-level look at 1.7 m. I did not find a quality source. The leads were a three.js forum thread on a procedural first-person walkthrough and one on SSAO for large procedural cities. The usual practice (AO baked into vertex colour, trim-sheet facades, distance fog, colour grading) is general knowledge, not evidence.
EVIDENCE: https://discourse.threejs.org/t/procedurally-generated-forbidden-city-full-first-person-walkthrough-zero-external-3d-models/95838 (not fetched)
STATUS: UNVERIFIED / ASSUMPTION
LICENCE: n/a
IMPACT: MVP

COMPARISON TABLE (status as verified above)

| Engine                    | Gzip size                                          | Large-world precision               | 3D Tiles                              | WebGPU                        | Licence          |
| ------------------------- | -------------------------------------------------- | ----------------------------------- | ------------------------------------- | ----------------------------- | ---------------- |
| Three + 3d-tiles-renderer | 134 KB min scene (WS2-03) plus plugin (unmeasured) | Local frame via ReorientationPlugin | Yes, most of the spec                 | Experimental, WebGL2 fallback | MIT + Apache-2.0 |
| R3F                       | +57.7 KB                                           | Same as Three                       | Via the 3d-tiles-renderer R3F binding | Same as Three                 | MIT              |
| Cesium 1.148.1            | Unknown (old community figures 513-745 KB)         | Built in, globe scale               | Native                                | No                            | Apache-2.0       |
| Babylon 9.40              | 1.9 MB full package (tree-shakeable)               | Built-in floating-origin flags      | Via 3d-tiles-renderer plugin          | Yes (unverified)              | Apache-2.0       |
| deck.gl / MapLibre        | maplibre 307 KB; deck.gl unmeasured                | Mercator maps                       | Tile layers; not a walk engine        | WIP                           | MIT / BSD-3      |

REJECTED ALTERNATIVES

- Cesium plus Three on a shared canvas: no supported depth sharing (WS2-09), two loops, state resets, and no WebGPU for Cesium.
- Cesium alone: no WebGPU (WS2-10) and heavy; weak for a custom stylised 1.7 m first-person look.
- deck.gl/MapLibre: not suited to a walkable 3D city (WS2-20).
- Babylon: viable but much heavier; reconsider only if Three's large-world handling fails the spike.
- WebGPU-first: experimental per its own manual (WS2-12) and Firefox/Android coverage is incomplete (WS2-11).

GAPS / UNKNOWNS

- I found no benchmark of 3d-tiles-renderer's draw-call and SSE behaviour on mobile (Q7). Plan a spike with a budget of well under 1,000 draw calls (my assumption, not evidence), using instancing and merged tiles.
- I did not obtain the current Cesium and deck.gl gzip sizes, or the 3d-tiles-renderer gzip size and its release date. I also did not confirm its KTX2/meshopt/Draco support in tiles.
- Mobile cost numbers for shadows, water, AO and the takram clouds on current devices are missing.
- The ground-level look (Q9) is covered only by an assumption.
- The ReorientationPlugin source I read was v0.5.0, not 0.5.5.
- Source disagreement: the web.dev article (2025-11-25) lists Chrome/Edge 144 and Firefox 141 and says Firefox Android is "in progress", while the GPUWeb wiki (2026-10-02) says it is flag-only. I trust the later wiki.

HANDOFFS

- WS-tile/compression: confirm that the tile format carries Draco/KTX2/meshopt, and keep Draco/meshopt decoders out of the main bundle (load them as separate workers or lazy chunks).
- WS-simulation: Rapier runs in the same local ENU frame (Y-up, metres), with the origin shifting only at city-expansion boundaries.
- WS-frontend: one `'use client'` engine leaf loaded via `next/dynamic` with `ssr: false`.

## Web lookups made (audit trail)

- WebFetch: https://api.github.com/repos/mrdoob/three.js/releases/latest
- WebFetch: https://api.github.com/repos/NASA-AMMOS/3d-tiles-renderer/releases/latest
- WebFetch: https://api.github.com/repos/CesiumGS/cesium/releases/latest
- WebFetch: https://caniuse.com/webgpu
- WebFetch: https://github.com/NASA-AMMOS/3d-tiles-renderer/releases
- WebFetch: https://bundlephobia.com/package/three@0.180.0
- WebSearch: takram three-geospatial atmosphere clouds Three.js WebGPU release
- WebSearch: CesiumJS and Three.js same canvas shared WebGL context depth integration issue
- WebFetch: https://community.cesium.com/t/integrate-cesiumjs-with-other-webgl-renderers-into-same-canvas/32080
- WebFetch: https://github.com/NASA-AMMOS/3d-tiles-renderer
- WebFetch: https://developer.mozilla.org/en-US/docs/Web/API/WebGPU_API
- WebFetch: https://github.com/mrdoob/three.js/releases/tag/r187
- WebFetch: https://raw.githubusercontent.com/NASA-AMMOS/3d-tiles-renderer/master/README.md
- WebFetch: https://registry.npmjs.org/3d-tiles-renderer/latest
- WebFetch: https://registry.npmjs.org/three/latest
- WebFetch: https://registry.npmjs.org/@babylonjs/core/latest
- WebFetch: https://registry.npmjs.org/@react-three/fiber/latest
- WebFetch: https://registry.npmjs.org/cesium/latest
- WebFetch: https://bundlephobia.com/api/size?package=three@0.187.0
- WebFetch: https://deno.bundlejs.com/?q=three@0.187.0&treeshake=[{WebGLRenderer,Scene,PerspectiveCamera,Mesh,BoxGeometry,MeshStandardMaterial}]
- WebFetch: https://github.com/NASA-AMMOS/3d-tiles-renderer/blob/master/README.md
- WebSearch: 3d-tiles-renderer WebGPU support three.js WebGPURenderer discussion
- WebSearch: WebGPU Firefox Android Safari support 2026 status shipped
- WebFetch: https://github.com/gpuweb/gpuweb/wiki/Implementation-Status
- WebFetch: https://discourse.threejs.org/t/webgpurenderer-2x-slower-cpu-and-5-10x-slower-first-frame-than-webglrenderer-on-many-mesh-scenes-r183-same-on-both-backends/91904
- WebFetch: https://github.com/takram-design-engineering/three-geospatial
- WebFetch: https://cesium.com/learn/cesiumjs-learn/cesiumjs-quickstart/
- WebFetch: https://raw.githubusercontent.com/NASA-AMMOS/3d-tiles-renderer/main/README.md
- WebFetch: https://unpkg.com/3d-tiles-renderer@0.5.5/README.md
- WebFetch: https://bundlephobia.com/api/size?package=@babylonjs/core@9.40.0
- WebFetch: https://registry.npmjs.org/maplibre-gl/latest
- WebFetch: https://registry.npmjs.org/@deck.gl/core/latest
- WebSearch: CesiumJS minified gzipped bundle size Cesium.js 1.14 tree shaking @cesium/engine size
- WebFetch: https://bundlephobia.com/api/size?package=cesium@1.148.1
- WebFetch: https://bundlephobia.com/api/size?package=maplibre-gl@6.22.0
- WebFetch: https://bundlephobia.com/api/size?package=@react-three/fiber@9.8.2
- WebFetch: https://threejs.org/docs/pages/TileShadowNode.html.md
- WebFetch: https://threejs.org/manual/en/webgpurenderer
- WebFetch: https://threejs.org/manual/pages/webgpurenderer
- WebFetch: https://cesium.com/blog/2017/10/23/integrating-cesium-with-threejs/
- WebSearch: 3d-tiles-renderer TilesRenderer ellipsoid local ENU frame reorient plugin precision floating origin three.js
- WebSearch: three.js mobile shadows cost cascaded shadow maps CSM performance low-end mobile baked AO city
- WebSearch: three.js Water Reflector planar reflection cost mobile half resolution lake water shader normal maps
- WebFetch: https://app.unpkg.com/3d-tiles-renderer@0.5.0/files/src/three/plugins/ReorientationPlugin.js
- WebFetch: https://threejs.org/docs/pages/CSMShadowNode.html.md
- WebSearch: CesiumJS WebGPU support roadmap
- WebSearch: deck.gl 9 WebGPU luma.gl 9.2 WebGPU support status three.js integration
- WebFetch: https://web.dev/blog/webgpu-supported-major-browsers
- WebSearch: procedural city first person ground level realism SSAO fog trim sheet window textures three.js procedural buildings look
- WebFetch: https://github.com/takram-design-engineering/three-geospatial/blob/main/packages/clouds/README.md
- WebFetch: https://doc.babylonjs.com/features/featuresDeepDive/scene/floating_origin
- WebFetch: https://threejs.org/docs/pages/WebGLRenderer.html.md
- WebSearch: Cesium "relative to center" OR "RTC" rendering precision jitter large coordinates 64-bit emulate encodeSplit vertex
- WebSearch: N8AO or GTAO post-processing mobile performance three.js ambient occlusion half resolution cost iPhone
