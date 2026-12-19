# WS5: Performance and cross-device

- Local transcript: `raw/ws5-performance-cross-device.jsonl`
- Tool calls made: 74

## Brief given to the agent

You are workstream WS5 (performance and cross-device) for Project Atlas: a lightweight, visually excellent, browser-based 3D recreation of Bengaluru (HSR Layout first, ~10-14 km2). It must run on low-end mobile, mid-range mobile, tablets, integrated-GPU laptops and high-end desktops; touch and mouse/keyboard. Today is 2026-12-17; record access dates and versions. Research only: write no files, install nothing. Use WebSearch/WebFetch extensively; VERIFIED = fetched and read. Direct URLs only. Read ./docs/research/ (01-supervisor-gate1.md, ws1-geospatial-data.md, ws2-engine-rendering.md, ws7-open-source.md, ws8-ux-visual-design.md) first; build on them, do not repeat. Do not invent guaranteed performance figures: targets are engineering goals with a stated benchmarking method; label every number as sourced or ASSUMPTION.

Provisional runtime: single Three.js r187, WebGLRenderer (WebGL2) baseline, WebGPU opt-in, 3d-tiles-renderer 0.5.5 with LRUCache byte caps, local ENU frame, tiles as GLB (3D Tiles 1.1) built offline, Next.js 16 client-only engine leaf.

Questions:

1. Device tiers (4): low-end mobile, mid-range mobile (and tablets), integrated-GPU laptop, high-end desktop. Real example devices that are common in India (verify with market-share sources, e.g. StatCounter/Counterpoint/IDC/Opensignal), GPU families, and detection signals (detect-gpu, navigator.deviceMemory, hardwareConcurrency, devicePixelRatio, WebGL renderer string, a short runtime benchmark). Browser-side limits: iOS Safari WebGL memory and canvas limits, Android Chrome tab memory kills, max texture size, MSAA support.
2. Budgets per tier (state as targets, method to measure): fps, frame time, triangles, draw calls, texture memory, geometry memory, GPU memory, JS heap, initial JS transfer, time to first visible 3D scene, tile latency, resolution scale cap. Provide the budget table. Cite sources for any anchor (e.g. Google/Apple/three.js/Khronos guidance, case studies).
3. Compression: geometry (Draco vs meshopt) and textures (KTX2 UASTC vs ETC1S, BasisU transcoder WASM size and decode time on mobile); GPU format support by device (ASTC/ETC2/BC7); the recommended pair, whether 3d-tiles-renderer's tile loader supports them (read its source/docs), where decoders run (workers).
4. Network: India mobile network realities (Opensignal/TRAI/Ookla reports 2025-2026: median download speeds, latency, 4G/5G share); first-view download budget and per-session budget; HTTP/2/3, range requests, brotli, CDN caching, service worker/IndexedDB persistent tile cache, prefetch policy.
5. Bounded memory: how to keep the whole city out of memory (tile cache caps, SSE thresholds, geometry/texture dispose discipline, texture pooling), measurable thresholds, leak detection.
6. Workers/OffscreenCanvas: what to move off the main thread (tile parse/decode, BVH build, collider build), OffscreenCanvas support matrix (Safari/Android), SharedArrayBuffer and COOP/COEP implications for hosting.
7. Adaptive quality: dynamic resolution scaling, quality ladder (shadows, AO, water, fog, view distance, LOD bias, foliage density), hysteresis, frame-time governor, thermal-throttle detection (what browsers expose), battery saver mode, user override.
8. Input: touch controls (virtual joystick + look-drag + pinch/altitude buttons), pointer lock and fallbacks, iOS quirks (gesture conflicts, 100vh, safe areas, audio unlock), gamepad optional.
9. Core Web Vitals and loading: what the Next.js SSR shell contains, poster/progressive reveal, LCP/INP targets, how the 3D scene starts (low-LOD terrain + buildings first), loading UX.
10. Benchmark harness: how to measure each budget in CI/devices (Playwright + CDP throttling, Chrome tracing, renderer.info, performance.measureUserAgentSpecificMemory, WebPageTest/real-device farms like BrowserStack), pass/fail per tier, regression gates.

Deliverable (cap ~1,800 words, <= ~45 notes). Each note: [WS5-nn] CLAIM / EVIDENCE: direct URL (accessed date; version) / STATUS: VERIFIED|UNVERIFIED|ASSUMPTION / LICENCE / IMPACT: MVP|Future. Include the budget table. End with Recommendation (ranked, kill criterion), Rejected alternatives, Gaps, Handoffs. Do not present memory as fact. Finish by calling SubagentHandback only if that tool is available to you; otherwise return the report as your final message.

## Final report (verbatim)

WS5 REPORT (performance and cross-device). Access date for every item: 2026-12-17. I wrote and installed nothing. The coordinator asked for sub-agent outputs to be saved in a sub-folder; this brief said research only, so please persist this text yourself.

RECOMMENDATION (ranked)

1. Ship a 4-tier quality ladder (T1 low mobile, T2 mid mobile/tablet, T3 iGPU laptop, T4 desktop). Pick the start tier from @pmndrs/detect-gpu plus a 3-second in-scene benchmark. Then run a frame-time governor with hysteresis, and give the user an override.
2. Tiles: GLB with EXT_meshopt_compression for geometry and KTX2 for textures. Textures are UASTC for normal/ORM and ETC1S for albedo, only after a size and quality A/B. Decode in workers. Set LRUCache byte caps per tier, far below the library default.
3. Cap first-view transfer. Show an SSR poster, then low-LOD terrain and buildings, then detail. Use Brotli, HTTP/2 or 3, and a persistent tile cache.
4. Build the benchmark harness in week 1, before art. It has three layers: Playwright with CDP for regressions, a real-device farm for gates, and in-app telemetry.

- Kill criterion: on a real T1 phone (Mali-G57 class, 4 GB RAM), if the HSR scene cannot hold 30 fps at DPR <= 1.25 with the tile cache <= 96 MB for 10 minutes of flight without a tab reload, drop the T1 target to a poster plus a 2D map fallback.

BUDGET TABLE. Every number is an ASSUMPTION (an engineering goal), not a sourced figure.
Anchors: forum rule of thumb "<1k draw calls, <2M triangles, ~2k textures" (WS5-17); Core Web Vitals (WS5-31); KTX GPU-memory savings (WS5-11); three minimal scene 134 KB gzip (WS2-03).

| Metric                                            | T1 low mobile    | T2 mid mobile/tablet | T3 iGPU laptop | T4 desktop |
| ------------------------------------------------- | ---------------- | -------------------- | -------------- | ---------- |
| fps (p50 / p5 floor)                              | 30 / 24          | 30-60 / 30           | 60 / 45        | 60 / 55    |
| frame time p95                                    | <=40 ms          | <=33 ms              | <=20 ms        | <=18 ms    |
| visible triangles                                 | 0.4M             | 1M                   | 2M             | 4M         |
| draw calls                                        | 150              | 300                  | 600            | 1000       |
| texture GPU memory                                | 64 MB            | 128 MB               | 256 MB         | 512 MB     |
| geometry memory                                   | 32 MB            | 64 MB                | 128 MB         | 256 MB     |
| total GPU estimate                                | 200 MB           | 350 MB               | 700 MB         | 1.2 GB     |
| JS heap                                           | 120 MB           | 220 MB               | 400 MB         | 600 MB     |
| tile LRU maxBytes (minBytes = 75%)                | 96 MB            | 160 MB               | 320 MB         | 512 MB     |
| resolution (DPR cap, max pixels)                  | 1.0-1.25, 1.0 MP | 1.5-2, 2.0 MP        | 1.5-2, 3.7 MP  | 2, 8.3 MP  |
| initial JS, gzip                                  | <=350 KB         | <=350 KB             | <=450 KB       | <=450 KB   |
| first-view bytes (page + first tiles)             | <=3 MB           | <=4 MB               | <=8 MB         | <=12 MB    |
| time to first 3D scene, throttled Fast 4G, 4x CPU | <=6 s            | <=5 s                | <=3 s          | <=2 s      |
| tile latency p95 (request to visible)             | <=1.2 s          | <=800 ms             | <=500 ms       | <=400 ms   |
| per-session network budget (soft)                 | 40 MB            | 80 MB                | 200 MB         | 300 MB     |
| Method for every row: see WS5-38 to WS5-41.       |

NOTES
[WS5-01] CLAIM: India mobile OS share is Android 94.75%, iOS 5.2% (Nov 2026). Vendors: Vivo 21.7%, Oppo 15.97%, Xiaomi 14.62%, Samsung 12.12%, Realme 8.77%, Motorola 7.25%. Android low and mid devices are the main target, not iPhones. / EVIDENCE: https://gs.statcounter.com/os-market-share/mobile/india and https://gs.statcounter.com/vendor-market-share/mobile/india (2026-12-17) / STATUS: VERIFIED / LICENCE: StatCounter terms (CC BY-SA 3.0 attribution) / IMPACT: MVP
[WS5-02] CLAIM: Counterpoint says Q3 2026 India shipments fell 20% YoY. Shares: Samsung 17%, vivo 16%, Oppo 12%, Xiaomi 12%. Sub-INR 20,000 fell 47%. MediaTek holds 45% of chipsets. The installed base is still low-end heavy even though new sales skew higher. / EVIDENCE: https://www.counterpointresearch.com/en/insights/india-smartphone-market-slumps-20-yoy-in-q3-sub-inr-20000-shipments-nearly-halve (2026-12-17) / STATUS: VERIFIED (the "installed base" inference is ASSUMPTION) / IMPACT: MVP
[WS5-03] CLAIM: Example T1/T2 device. Galaxy A07 (5G) has a Dimensity 6300 and Mali-G57 MC2 with 4 or 6 GB RAM (search summary of GSMArena). The A07 4G uses a Helio G99 class chip. Omdia credits the Galaxy A07/A17/A27 with Samsung's volume. Other T1 candidates are the Redmi 14C 5G and Realme/Vivo Y series. Their GPUs are UNVERIFIED. / EVIDENCE: https://www.gsmarena.com/samsung_galaxy_a07-14066.php (search snippet only, not fetched) / STATUS: UNVERIFIED / IMPACT: MVP
[WS5-04] CLAIM: India PC market Q3 2026 is about 4.4-4.5M units. Notebooks were 3.6M. Entry-level and consumer volume is dominated by Intel UHD/Iris Xe and AMD Vega-class iGPUs, plus Apple M for premium. I found no source for the GPU mix. / EVIDENCE: https://omdia.tech.informa.com/pr/2026/dec/indias-pc-market-declines-8point8percent-in-3q26-as-early-buying-unwinds-and-component-costs-rise (search snippet) / STATUS: UNVERIFIED for GPU mix / IMPACT: MVP
[WS5-05] CLAIM: @pmndrs/detect-gpu returns tier 0-3. Tier 0 is no WebGL, blocklisted, or <15 fps. Tiers 1/2/3 mean >=15/30/60 fps on a gfxbench-derived benchmark. mobileTiers and desktopTiers default to [0,15,30,60]. The result includes isMobile, gpu and type. The data comes from the UNPKG CDN and can be self-hosted via benchmarksURL. The source stopped updating in Dec 2025. Apple GPUs are masked in WebGL renderer strings, so expect coarse results on iOS. / EVIDENCE: https://cdn.jsdelivr.net/npm/@pmndrs/detect-gpu@6.0.15/README.md / STATUS: VERIFIED (iOS masking is ASSUMPTION) / LICENCE: MIT (UNVERIFIED) / IMPACT: MVP
[WS5-06] CLAIM: navigator.deviceMemory is non-standard and limited availability. It is coarsened to powers of two, clamped to implementation-defined bounds, and HTTPS only. Safari and Firefox do not expose it (my recollection; the fetched page omitted the compatibility table). Treat it as a hint only. / EVIDENCE: https://developer.mozilla.org/en-US/docs/Web/API/Navigator/deviceMemory / STATUS: VERIFIED (values, caveats), UNVERIFIED (per-browser support) / IMPACT: MVP
[WS5-07] CLAIM: Detection signals to combine (ASSUMPTION of design): WebGL UNMASKED_RENDERER string (Mali/Adreno/Apple/Intel/NVIDIA), detect-gpu tier, deviceMemory, hardwareConcurrency, devicePixelRatio and screen size, MAX_TEXTURE_SIZE and MAX_SAMPLES, plus a short benchmark that renders the real scene for about 3 s at a fixed camera and picks a tier from p50 frame time. Do not trust any single signal. / STATUS: ASSUMPTION / IMPACT: MVP
[WS5-08] CLAIM: MAX_TEXTURE_SIZE on Android: 100% >=4096, 77% >=8192, 3% >=16384. iOS: 95% >=16384. Use 2048 or 4096 maximum textures anyway. MAX_SAMPLES: all platforms >=4 (MSAA 4x available). Android >=8 is only 2%. The survey page shows no date. / EVIDENCE: https://web3dsurvey.com/webgl2/parameters/MAX_TEXTURE_SIZE and https://web3dsurvey.com/webgl2/parameters/MAX_SAMPLES / STATUS: VERIFIED (undated) / IMPACT: MVP
[WS5-09] CLAIM: iOS Safari has no published per-tab memory limit. Users report crashes or reloads after low-memory warnings with about 300 MB of GPU memory in use. A WebKit bug about this (filed 2023-09-18) is still open and reported on iOS 26 beta in 2025-09. The GPU and WebContent processes are charged to the tab. The Apple forum thread has no authoritative answer. Plan T2 for <=350 MB total GPU and treat that figure as ASSUMPTION. / EVIDENCE: https://bugs.webkit.org/show_bug.cgi?id=261685 and https://developer.apple.com/forums/thread/741624 / STATUS: VERIFIED (anecdotes), UNVERIFIED (limits) / IMPACT: MVP
[WS5-10] CLAIM: Android Chrome. I found no official per-tab limit. A Unity report says 32-bit Chrome on Android fails WASM memory growth above 256 MB. Kills are OS-level when RAM runs out. Handle webglcontextlost and restore events, and keep WASM memory small. / EVIDENCE: https://discussions.unity.com/t/android-chromium-unable-to-grow-allocated-memory-above-256mb-confirmed/818820 / STATUS: UNVERIFIED (single, older report) / IMPACT: MVP
[WS5-11] CLAIM: KTX2 textures stay compressed in GPU memory. Khronos examples: Duck GPU memory fell from 1.5 MB (PNG) to 277 KB, and Lamp from 96 MB to 21 MB. File size is not guaranteed to shrink. / EVIDENCE: https://github.com/KhronosGroup/3D-Formats-Guidelines/blob/main/KTXArtistGuide.md / STATUS: VERIFIED / LICENCE: Apache-2.0 (UNVERIFIED) / IMPACT: MVP
[WS5-12] CLAIM: ETC1S gives greater compression and suits albedo and solid colours. UASTC gives higher quality and handles normal and ORM maps. ETC1S-only on a complex texture showed visible block artifacts. / EVIDENCE: KTXArtistGuide (above) and https://github.com/KhronosGroup/3D-Formats-Guidelines/blob/main/KTXDeveloperGuide.md / STATUS: VERIFIED / IMPACT: MVP
[WS5-13] CLAIM: three r187 KTX2Loader picks the target by priority. UASTC: ASTC, BC7, ETC2, ETC1, BC1/3, PVRTC. ETC1S: ETC2, ETC1, BC7, BC1/3, PVRTC (no ASTC). It transcodes in a worker pool (setWorkerLimit) and transfers buffers back. detectSupport(renderer) is required. Multiple loaders trigger a warning. / EVIDENCE: https://raw.githubusercontent.com/mrdoob/three.js/r187/examples/jsm/loaders/KTX2Loader.js / STATUS: VERIFIED / LICENCE: MIT / IMPACT: MVP
[WS5-14] CLAIM: Support (web3dsurvey, undated). ASTC: Android 99.78%, iOS 99.81%, Mac 93.78%, Linux 78%, Windows 3.34%. ETC2: Android 99.87%, iOS 99.81%, Windows 3.35%. BC7 (bptc): Windows 99.72%, Mac 86.69%, iOS 56%, Android 24%. So mobile gets ASTC or ETC2 and Windows laptops and desktops get BC7. Keep the KTX2 supercompressed source, not per-format files. / EVIDENCE: https://web3dsurvey.com/webgl2/extensions/WEBGL_compressed_texture_astc , .../WEBGL_compressed_texture_etc , .../EXT_texture_compression_bptc / STATUS: VERIFIED (undated) / IMPACT: MVP
[WS5-15] CLAIM: Decoder sizes shipped with three@0.187.0. Basis: basis_transcoder.wasm 527 kB + js 57.5 kB. Draco: draco_decoder.wasm 286 kB, draco_decoder.js 719 kB (fallback), wrapper 58.8 kB. The meshopt decoder is a much smaller WASM module (size not measured). These are raw sizes, not gzip. Load the decoders lazily, and only from workers. / EVIDENCE: https://app.unpkg.com/three@0.187.0/files/examples/jsm/libs/basis and .../libs/draco / STATUS: VERIFIED (sizes), UNVERIFIED (meshopt size) / IMPACT: MVP
[WS5-16] CLAIM: Meshopt vs Draco. Draco gives smaller files (Cesium NYC test: gzip 738 MB, Draco 179 MB, Draco+gzip 149 MB). Meshopt decodes faster. Elf3d reports tablet decode 1.10 s (meshopt) vs 2.45 s (Draco), Draco about 11% smaller. Porsche reports Draco on an iPhone 12 varied 1043-5089 ms. These are vendor and anecdote figures. Meshopt needs gzip or Brotli on the wire and the -cc flag. Recommend meshopt, with a Draco bake-off on real tiles. / EVIDENCE: https://cesium.com/blog/2018/04/09/draco-compression/ , https://elf3d.pages.dev/blog/blog-25-008.html , https://meshoptimizer.org/gltf/ (search snippets plus page) / STATUS: UNVERIFIED for Elf3d and Porsche, VERIFIED for meshoptimizer docs / IMPACT: MVP
[WS5-17] CLAIM: Forum rules of thumb for mobile three.js: <1k draw calls, ~<2M triangles, ~2k max texture, KTX2, cap pixel ratio with Math.min(devicePixelRatio, 2) (iPhones can report up to 4), at most one real-time shadow caster, bake lighting, dispose the Draco/KTX2 loaders. One thread, not a benchmark. / EVIDENCE: https://discourse.threejs.org/t/what-are-your-best-practices-for-keeping-three-js-scenes-performant-on-mobile-devices/95775 / STATUS: VERIFIED (as opinions) / IMPACT: MVP
[WS5-18] CLAIM: 3d-tiles-renderer 0.5.5 supports all three decoders. GLTFExtensionsPlugin takes dracoLoader, ktxLoader and meshoptDecoder (default null) and wires them to the tile GLTFLoader. With autoDispose true its dispose() calls ktxLoader.dispose() and dracoLoader.dispose() without a null check, so pass both loaders or set autoDispose false. This closes the supervisor gap on compression support. / EVIDENCE: https://unpkg.com/3d-tiles-renderer@0.5.5/src/three/plugins/GLTFExtensionsPlugin.js / STATUS: VERIFIED / LICENCE: Apache-2.0 / IMPACT: MVP
[WS5-19] CLAIM: Tile-cache and queue defaults (docs for 0.5.0, not 0.5.5). LRUCache minBytesSize ~322 MB and maxBytesSize ~430 MB, unloadPercent 0.05 (byte caps need three r166+). errorTarget 16. downloadQueue.maxJobs 25, parseQueue.maxJobs 5, maxTilesProcessed 250. lruCache cannot be replaced after the first update(), and queues can't be reconfigured after first update. The 430 MB default is too large for T1 and T2, so set caps at construction. / EVIDENCE: https://app.unpkg.com/3d-tiles-renderer@0.5.0/files/src/core/renderer/API.md / STATUS: VERIFIED (0.5.0), UNVERIFIED (0.5.5 identical) / IMPACT: MVP
[WS5-20] CLAIM: No built-in 3TZ plugin found. The plugin docs say PMTiles needs range requests that the browser does not cache automatically, and recommend a service worker. For GLB tiles over HTTP, rely on plain GET plus CDN caching, not archives. / EVIDENCE: https://app.unpkg.com/3d-tiles-renderer@0.5.0/files/src/three/plugins/API.md (search snippet) / STATUS: UNVERIFIED / IMPACT: Future
[WS5-21] CLAIM: Opensignal India, data 2026-07-01 to 2026-09-28 (via TelecomLead, secondary). Overall download Jio 115.4, Airtel 63.6, Vi 26.9, BSNL 10.5 Mbps. 5G download Jio 203.5, Airtel 176.4, Vi 141.5 Mbps. 5G availability Airtel 71.1%, Jio 70.8%, Vi 43.6%, BSNL 2.6%. No latency in that article. Opensignal's own page returned 403. Design for the 10-25 Mbps tail (Vi, BSNL, 4G fallback), not Jio 5G. / EVIDENCE: https://telecomlead.com/5g/jio-leads-india-mobile-network-reliability-and-5g-download-speed-airtel-maintains-narrow-lead-in-5g-availability-128758 / STATUS: VERIFIED (secondary) / IMPACT: MVP
[WS5-22] CLAIM: Opensignal Sep-Nov 2025: Jio 5G availability 68.1%, Airtel 66.6%, Vi 32.5%. Time on 5G: Jio 67.3%, Airtel 28.0%, Vi 9.7%. Airtel and Vi users spend most time off 5G. / EVIDENCE: https://techblog.comsoc.org/2025/12/30/opensignal-real-world-5g-deployment-in-india-market-status-what-happened-to-5gi/ / STATUS: VERIFIED (secondary) / IMPACT: MVP
[WS5-23] CLAIM: Ookla Q3 2026 (secondary): India p90 jitter 72 ms, the highest of 25 markets. SA was 53.8% of 5G readings from Android. A median of 131.77 Mbps for Aug 2025 was reported by search only. I found no median mobile latency. / EVIDENCE: https://telecomtalk.info/ookla-lower-download-latency-indias-standalone-5g/1014579/ (403, search summary only) / STATUS: UNVERIFIED / IMPACT: MVP
[WS5-24] CLAIM: TRAI year 2025-26: 1,141.85M mobile subscribers (ex-M2M), 16.61M FWA; average data use 26.7 GB per subscriber per month (secondary). No 4G/5G split verified. / EVIDENCE: https://trai.gov.in/sites/default/files/2026-10/YIR_05102026_0.pdf (search snippet, not read) / STATUS: UNVERIFIED / IMPACT: Future
[WS5-25] CLAIM: Safari 17+ origin quota is up to 60% of disk (browser app), 15% for other apps, and eviction is per origin in LRU order. persist() is granted by heuristic. Safari does not guarantee persistence, so the tile cache must tolerate eviction. I did not verify Cache API vs IndexedDB specifics or the old 7-day rule. / EVIDENCE: https://webkit.org/blog/14403/updates-to-storage-policy/ / STATUS: VERIFIED / IMPACT: MVP
[WS5-26] CLAIM: Hosting and cache (design): Brotli on GLB/JSON, content-hashed immutable tile URLs with Cache-Control immutable, HTTP/2 or 3 on the CDN, a service worker with the Cache API for tiles, no tile prefetch on save-data or 3G. Prefetch only the ring of tiles 1 away from the camera in the travel direction, at idle priority. The HTTP/3 and prefetch gains are unmeasured. / STATUS: ASSUMPTION / IMPACT: MVP
[WS5-27] CLAIM: OffscreenCanvas is Baseline widely available (since Mar 2023). caniuse global 96.94%. Safari 17.0+ supports it (16.2-16.6 partial). Samsung Internet 10.1+. Chrome for Android is listed as "159" which looks odd, so recheck. WebGL in a worker on iOS: UNVERIFIED. Keep rendering on the main thread for MVP and move only decode and BVH to workers. / EVIDENCE: https://caniuse.com/offscreencanvas and https://developer.mozilla.org/en-US/docs/Web/API/OffscreenCanvas / STATUS: VERIFIED (support), UNVERIFIED (iOS WebGL in worker) / IMPACT: MVP
[WS5-28] CLAIM: Cross-origin isolation (COOP same-origin plus COEP require-corp) is needed for SharedArrayBuffer and performance.measureUserAgentSpecificMemory(). Every cross-origin subresource then needs CORS or CORP. COEP credentialless was Chrome-only when the article was last updated (June 2022). Recommendation: no SAB in production (COEP breaks third-party tiles, fonts and analytics). Enable COOP/COEP only on a staging and CI host for memory measurement. / EVIDENCE: https://web.dev/articles/coop-coep and https://developer.mozilla.org/en-US/docs/Web/API/Performance/measureUserAgentSpecificMemory / STATUS: VERIFIED / IMPACT: MVP
[WS5-29] CLAIM: What to move to workers: tile parse (GLTFLoader is main-thread, though Basis and Draco decode already run in workers, so wrap tile parse in a worker as a later optimisation), three-mesh-bvh generation (it ships worker support, UNVERIFIED), and collider mesh build for nearby tiles only. Keep BVHs only for tiles within about 150 m. / STATUS: ASSUMPTION, builds on WS7-09 / IMPACT: MVP
[WS5-30] CLAIM: Compute Pressure API exposes nominal / fair / serious / critical for "cpu" and "thermals" sources. It is Experimental, limited availability, secure context only, with the "compute-pressure" Permissions-Policy. There is no standard GPU thermal signal. Use it where present, otherwise infer throttling from frame-time drift. Support in Safari and Android Chrome is UNVERIFIED (the caniuse page did not load). / EVIDENCE: https://developer.mozilla.org/en-US/docs/Web/API/Compute_Pressure_API / STATUS: VERIFIED (API), UNVERIFIED (support) / IMPACT: MVP (optional input)
[WS5-31] CLAIM: Core Web Vitals "good": LCP <=2.5 s, INP <=200 ms, CLS <=0.1, at the 75th percentile, split by mobile and desktop. / EVIDENCE: https://web.dev/articles/vitals (updated 2024-10-31) / STATUS: VERIFIED / IMPACT: MVP
[WS5-32] CLAIM: Next.js shell design. The LCP element is a static, preloaded poster (AVIF/WebP, <=60 KB, aspect-ratio reserved) rendered by a server component with no JS needed. The three.js leaf loads via next/dynamic ssr:false after the first paint, and only after a tap on "Explore" on T1 (saves data and avoids INP hits). Loading UX is a progress bar tied to tile bytes. Order: terrain at coarse LOD, then roads, then buildings, then textures. / STATUS: ASSUMPTION (builds on WS2-19) / IMPACT: MVP
[WS5-33] CLAIM: Adaptive quality. Drei PerformanceMonitor is a usable pattern: it samples every 250 ms, keeps 10 samples, fires when 75% fall outside [50,60] fps, steps the factor by 0.1, and falls back after N flip-flops. I did not read its source. Own governor: step the DPR first (min 0.6 of the native DPR), then shadows, AO, water, foliage density, view distance and LOD bias (errorTarget up from 16). Downgrade after 1 s of p95 > budget. Upgrade only after 10 s of headroom, max one step per 10 s, and lock after 3 flip-flops. The thresholds are ASSUMPTION. / EVIDENCE: https://drei.docs.pmnd.rs/performances/performance-monitor / STATUS: VERIFIED (drei defaults), ASSUMPTION (ladder) / IMPACT: MVP
[WS5-34] CLAIM: Quality ladder by tier, as a design table (ASSUMPTION): T1 no shadows, baked AO, fog, errorTarget 24, DPR <=1.25. T2 one 1024 PCF shadow around the player, errorTarget 16. T3 adds half-res AO and 2048 shadows. T4 adds CSM, planar water reflection, errorTarget 8. Battery saver (a user toggle, because navigator.getBattery is Chromium-only, UNVERIFIED here) caps at 30 fps and DPR 1. A manual quality override is always visible. / STATUS: ASSUMPTION / IMPACT: MVP
[WS5-35] CLAIM: Pointer Lock is unsupported on iOS Safari, Chrome for Android and Samsung Internet (global 35.13% support in caniuse). Desktop: PointerLockControls with an Esc fallback and a drag-look fallback. Touch: left virtual joystick, right look-drag, +/- altitude buttons (also needed as non-drag alternatives under WCAG 2.5.7, with targets >=44 px per WS8-19). / EVIDENCE: https://caniuse.com/pointerlock / STATUS: VERIFIED / IMPACT: MVP
[WS5-36] CLAIM: Mobile layout. 100vh equals the large viewport, so use 100dvh (or svh) for the canvas container and env(safe-area-inset-*) for HUD padding. dvh resizes during scroll, so use svh for the container and set the canvas size on resize events only. Also set touch-action: none on the canvas and block pinch-zoom and double-tap-zoom. For iOS audio, create or resume the AudioContext inside the first touch or click. The last two are my recollection (UNVERIFIED). / EVIDENCE: https://developer.mozilla.org/en-US/docs/Web/CSS/length / STATUS: VERIFIED (units), UNVERIFIED (iOS quirks) / IMPACT: MVP
[WS5-37] CLAIM: Memory discipline (design). Tile LRU byte caps are set per tier (table). The tile system disposes geometry, materials and textures on eviction, and a counter asserts that renderer.info.memory.geometries/textures return to the baseline after a fly-away-and-back loop. Share a texture atlas pool, with no per-tile unique materials. Dispose BVH and colliders on unload. One KTX2Loader instance only. Handle webglcontextlost. Leak gate: heap and renderer.info.memory slope <= 1 MB/min over a 10-min loop. All thresholds are ASSUMPTION. / STATUS: ASSUMPTION / IMPACT: MVP
[WS5-38] CLAIM: Playwright can drive CDP: Network.emulateNetworkConditions and Emulation.setCPUThrottlingRate (a slowdown multiplier). It is Chromium only (Firefox emulates offline only). CPU throttling does not model GPU cost. Headless runs use a software GL (SwiftShader, my recollection), so the CI layer measures bytes, JS time, draw calls and triangles via renderer.info, and not fps. DevTools notes it can't fully simulate mobile CPUs and offers a calibrate option for low and mid-tier presets. / EVIDENCE: https://developer.chrome.com/docs/devtools/performance/reference and a CDP gist https://gist.github.com/hugoeanogueira/1bbd3251f3d169fc4901e4abcf640755 / STATUS: VERIFIED (CPU throttle semantics and DevTools caveat), ASSUMPTION (SwiftShader) / IMPACT: MVP
[WS5-39] CLAIM: Harness layers. (a) CI per PR: Playwright on a fixed camera path, with CDP "Fast 4G" plus 4x CPU, logging bytes, JS heap, renderer.info.render.calls/triangles, long tasks, LCP/INP, and gating on regressions >10% vs main. (b) Nightly: real-device farm (BrowserStack or a device lab with T1 Mali, T2 iPhone and iPad, T3 Intel laptop) running the same scripted path, with fps and p95 frame time from requestAnimationFrame deltas and Chrome tracing. (c) Field: Web Vitals plus frame-time and tier telemetry (opt-in). BrowserStack's device list and pricing are UNVERIFIED here. / STATUS: ASSUMPTION / IMPACT: MVP
[WS5-40] CLAIM: Memory measurement. performance.measureUserAgentSpecificMemory() needs crossOriginIsolated (WS5-28), is experimental, returns values not comparable across browsers, and MDN suggests sampling at randomized intervals. Use it only in the Chromium CI build on the isolated staging host, and use renderer.info plus WebGL memory estimates (bytes of textures x 1.33 for mipmaps) elsewhere. / EVIDENCE: https://developer.mozilla.org/en-US/docs/Web/API/Performance/measureUserAgentSpecificMemory / STATUS: VERIFIED / IMPACT: MVP
[WS5-41] CLAIM: Pass/fail per tier. A build passes a tier when, on the scripted path on its reference device, p50 fps and p5 floor, p95 frame time, draw calls, triangles, GPU memory estimate, first-view bytes and time-to-first-scene all meet the table, and the 10-minute run finishes with no context loss or reload. Regression gates: bytes +10%, draw calls +10%, p95 frame time +10%, any new leak. / STATUS: ASSUMPTION / IMPACT: MVP

REJECTED ALTERNATIVES

- A single quality level for all devices: T1 and T4 differ by more than 10x in frame budget.
- SharedArrayBuffer and COOP/COEP in production: it breaks third-party resources for little gain (WS5-28).
- Draco as the default geometry codec: smallest, but large WASM and slower, variable decode on phones (WS5-16). It stays as a bake-off candidate.
- ETC1S for all textures: visible artifacts on complex and packed maps (WS5-12).
- A native-resolution canvas on phones: iPhone DPR can be up to 4 (WS5-17).
- Relying on the Compute Pressure API for throttling: experimental, support unverified (WS5-30).

GAPS (could not verify)

- Opensignal and Ookla primary pages (403): the speeds are via secondary sources. No median mobile latency.
- TRAI 4G/5G subscriber split.
- Any official iOS Safari or Android Chrome per-tab memory limit. Only bug reports and forums exist.
- Basis and meshopt decode time on a real Mali phone, and the meshopt decoder size. No measured figure was found.
- Which Indian low-end phones have which GPU (only the Galaxy A07 was found), and the iGPU mix of Indian laptops.
- Whether WebGL in an OffscreenCanvas worker works on iOS.
- The 3d-tiles-renderer 0.5.5 defaults (I read the 0.5.0 docs), and its behaviour on mobile (SSE and draw calls), which still needs the spike.
- web3dsurvey figures are undated.
- Whether PerformanceMonitor defaults are right for this scene.
- BrowserStack device availability and cost.
- Every budget number is an ASSUMPTION until the week-1 harness has measured it.

HANDOFFS

- WS3 / tile pipeline: bake offline with gltfpack (meshopt -cc) and KTX2 (UASTC for normal/ORM, ETC1S for albedo). Run a Draco A/B. Keep atlas sizes <=2048 and provide 3 LODs. Pass dracoLoader and ktxLoader to GLTFExtensionsPlugin or set autoDispose false.
- WS2 / engine: set LRUCache byte caps and errorTarget at construction, one KTX2Loader, reversed depth, dispose discipline, and a quality-ladder hook.
- WS6 / simulation: BVH and colliders only for tiles within about 150 m, built in a worker.
- WS8 / UX: HUD safe-area and dvh layout, touch controls with >=44 px targets, quality override, battery saver and a loading screen.
- Coordinator: persist this report. Ask the user about the device floor (is T1 in scope?) and the data-cost tolerance.

## Web lookups made (audit trail)

- WebFetch: https://github.com/NASA-AMMOS/3d-tiles-renderer/blob/master/src/three/plugins/GLTFExtensionsPlugin.js
- WebSearch: Opensignal India mobile network experience report 2026 download speed 5G
- WebFetch: https://insights.opensignal.com/india
- WebFetch: https://raw.githubusercontent.com/NASA-AMMOS/3d-tiles-renderer/master/src/three/plugins/GLTFExtensionsPlugin.js
- WebFetch: https://raw.githubusercontent.com/NASA-AMMOS/3d-tiles-renderer/master/src/three/plugins/GLTFExtensionsPlugin.js
- WebSearch: StatCounter India mobile vendor market share 2026 Android iOS
- WebFetch: https://gs.statcounter.com/vendor-market-share/mobile/india
- WebFetch: https://gs.statcounter.com/os-market-share/mobile/india
- WebFetch: https://unpkg.com/3d-tiles-renderer@0.5.5/src/three/plugins/GLTFExtensionsPlugin.js
- WebFetch: https://unpkg.com/3d-tiles-renderer@0.5.5/
- WebFetch: https://insights.opensignal.com/2025/12/5g-experience-in-india-from-rollout-to-real-world-impact/dt
- WebFetch: https://techblog.comsoc.org/2025/12/30/opensignal-real-world-5g-deployment-in-india-market-status-what-happened-to-5gi/
- WebSearch: Ookla Speedtest Global Index India median mobile download speed latency ms 2026
- WebSearch: TRAI performance indicator report 2026 5G subscribers India wireless data subscribers 4G share
- WebFetch: https://telecomtalk.info/airtel-edges-jio-in-5g-availability-gamingandlivevideo/1014042/
- WebFetch: https://telecomtalk.info/ookla-lower-download-latency-indias-standalone-5g/1014579/
- WebFetch: https://github.com/BinomialLLC/basis_universal/wiki/Basis-Universal-Texture-Format-FAQ
- WebFetch: https://github.com/KhronosGroup/3D-Formats-Guidelines/blob/main/KTXArtistGuide.md
- WebFetch: https://data.jsdelivr.com/v1/packages/npm/three@0.187.0/flat
- WebFetch: https://raw.githubusercontent.com/mrdoob/three.js/r187/examples/jsm/loaders/KTX2Loader.js
- WebFetch: https://github.com/KhronosGroup/3D-Formats-Guidelines/blob/main/KTXDeveloperGuide.md
- WebFetch: https://meshoptimizer.org/gltf/
- WebFetch: https://app.unpkg.com/three@0.187.0/files/examples/jsm/libs/basis
- WebFetch: https://app.unpkg.com/three@0.187.0/files/examples/jsm/libs/draco
- WebSearch: iOS Safari WebGL memory limit canvas size limit 16777216 pixels crash tab reload three.js
- WebSearch: detect-gpu pmndrs README benchmark tiers mobile GPU tier 0-3
- WebFetch: https://cdn.jsdelivr.net/npm/@pmndrs/detect-gpu@6.0.15/README.md
- WebFetch: https://developer.apple.com/forums/thread/741624
- WebFetch: https://caniuse.com/offscreencanvas
- WebFetch: https://web.dev/articles/vitals
- WebFetch: https://developer.mozilla.org/en-US/docs/Web/API/Compute_Pressure_API
- WebFetch: https://developer.mozilla.org/en-US/docs/Web/API/Performance/measureUserAgentSpecificMemory
- WebFetch: https://developer.mozilla.org/en-US/docs/Web/API/Navigator/deviceMemory
- WebFetch: https://developer.mozilla.org/en-US/docs/Web/API/OffscreenCanvas
- WebFetch: https://caniuse.com/compute-pressure
- WebFetch: https://discourse.threejs.org/t/what-are-your-best-practices-for-keeping-three-js-scenes-performant-on-mobile-devices/95775
- WebSearch: Draco vs meshopt glTF decode time benchmark compression ratio comparison with gzip
- WebFetch: https://threejs.org/manual/en/optimize-lots-of-objects.html
- WebFetch: https://gist.github.com/donmccurdy/dfd023683a3c35fa910f88c4a3267dbf
- WebFetch: https://web3dsurvey.com/webgl2/parameters/MAX_TEXTURE_SIZE
- WebFetch: https://web3dsurvey.com/webgl2/parameters/MAX_SAMPLES
- WebFetch: https://web.dev/articles/coop-coep
- WebFetch: https://raw.githubusercontent.com/NASA-AMMOS/3DTilesRendererJS/master/src/three/TilesRenderer.README.md
- WebFetch: https://github.com/NASA-AMMOS/3DTilesRendererJS/blob/master/src/three/TilesRenderer.README.md
- WebFetch: https://github.com/NASA-AMMOS/3d-tiles-renderer/blob/master/src/three/renderer/README.md
- WebSearch: 3d-tiles-renderer TilesRenderer lruCache maxBytesSize minBytesSize errorTarget downloadQueue parseQueue docs
- WebFetch: https://app.unpkg.com/3d-tiles-renderer@0.5.0/files/src/core/renderer/API.md
- WebSearch: Playwright CDP Network.emulateNetworkConditions Emulation.setCPUThrottlingRate performance testing WebGL Chromium
- WebFetch: https://developer.chrome.com/docs/devtools/performance/reference
- WebSearch: Counterpoint IDC India smartphone shipments Q3 2026 price segment under Rs 15000 share best-selling models
- WebSearch: best selling smartphones India 2026 Redmi A5 Galaxy A15 Vivo Y Realme Narzo chipset Helio G85 Unisoc Mali GPU
- WebFetch: https://bugs.webkit.org/show_bug.cgi?id=261685
- WebFetch: https://www.counterpointresearch.com/en/insights/india-smartphone-market-slumps-20-yoy-in-q3-sub-inr-20000-shipments-nearly-halve
- WebFetch: https://www.gsmarena.com/samsung_galaxy_a17_5g-13911.php
- WebFetch: https://www.gsmarena.com/xiaomi_redmi_14c_5g-13370.php
- WebSearch: gsmarena Samsung Galaxy A07 specs chipset GPU RAM
- WebFetch: https://webkit.org/blog/14403/updates-to-storage-policy/
- WebFetch: https://caniuse.com/pointerlock
- WebFetch: https://developer.mozilla.org/en-US/docs/Web/CSS/length
- WebSearch: 3d-tiles-renderer 3TZ plugin range requests archive 3tz support TilesRenderer
- WebFetch: https://telecomlead.com/5g/jio-leads-india-mobile-network-reliability-and-5g-download-speed-airtel-maintains-narrow-lead-in-5g-availability-128758?amp=1
- WebFetch: https://telanganatoday.com/india-moves-up-one-spot-in-global-rankings-for-median-mobile-speeds-report
- WebFetch: https://drei.docs.pmnd.rs/performances/performance-monitor
- WebFetch: https://web3dsurvey.com/webgl2/extensions/WEBGL_compressed_texture_astc
- WebFetch: https://web3dsurvey.com/webgl2/extensions/WEBGL_compressed_texture_etc
- WebFetch: https://web3dsurvey.com/webgl2/extensions/EXT_texture_compression_bptc
- WebSearch: IDC India PC market Q3 2026 notebooks shipments HP Lenovo Dell share entry-level Intel Core i3 Ryzen
- WebSearch: Chrome Android WebGL tab crash out of memory "Aw, Snap" renderer killed low-end device 2GB RAM web performance texture memory
