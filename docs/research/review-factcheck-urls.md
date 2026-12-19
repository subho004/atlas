# Independent fact-check of 18 key claims against primary sources

- Local transcript: `raw/review-factcheck-urls.jsonl`
- Tool calls made: 25

## Brief given to the agent

You are a fact-checker for a research document (Project Atlas). Do not trust prior reports; independently verify each claim below by fetching the given primary URL (WebFetch) and reading it. Today is 2026-12-17. Research only: write no files. For each item return: CLAIM, URL fetched, what the page actually says (a short paraphrase or <15 word quote), verdict CONFIRMED | CONTRADICTED | NOT FOUND ON PAGE | COULD NOT FETCH, and a one-line correction if wrong. Be strict: 'not found on page' is not 'confirmed'. If a page is unreachable try one alternate primary source.

1. three.js latest release is r187 (0.187.0) published around 2026-10-30: https://api.github.com/repos/mrdoob/three.js/releases/latest and https://registry.npmjs.org/three/latest
2. three.js WebGPURenderer manual describes it as 'still experimental' and mentions automatic WebGL2 fallback / forceWebGL: https://threejs.org/manual/pages/webgpurenderer
3. 3d-tiles-renderer GLTFExtensionsPlugin accepts dracoLoader, ktxLoader and meshoptDecoder: https://unpkg.com/3d-tiles-renderer@0.5.5/src/three/plugins/GLTFExtensionsPlugin.js ; and the npm latest version is 0.5.5: https://registry.npmjs.org/3d-tiles-renderer/latest
4. 3d-tiles-renderer LICENSE is plain Apache-2.0 with no name-endorsement clause beyond the standard trademark section: https://raw.githubusercontent.com/NASA-AMMOS/3DTilesRendererJS/master/LICENSE
5. Overture buildings theme licence is ODbL and sources include OSM, Microsoft, Google Open Buildings, Esri Community Maps: https://docs.overturemaps.org/attribution/ and https://docs.overturemaps.org/guides/buildings/
6. Copernicus GLO-30 required notice text and 'produced using Copernicus WorldDEM-30' wording for modified data: https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM
7. Meta/WRI canopy height map is CC BY 4.0: https://registry.opendata.aws/dataforgood-fb-forests/
8. Google Open Buildings v3 is CC BY-4.0 or ODbL-1.0 and covers India; the 2.5D Temporal dataset licence and its India coverage: https://sites.research.google/gr/open-buildings/ and https://sites.research.google/gr/open-buildings/temporal/
9. Microsoft GlobalMLBuildingFootprints licence per its README: https://raw.githubusercontent.com/microsoft/GlobalMLBuildingFootprints/main/README.md
10. Google Photorealistic 3D Tiles policy forbids caching/offline use and deriving models: https://developers.google.com/maps/documentation/tile/policies
11. @dimforge/rapier3d 0.21.0 package size (about 5 MB unpacked; wasm about 3.08 MB): https://registry.npmjs.org/@dimforge/rapier3d/latest
12. SunCalc 2.1.4 and its stated accuracy; licence in repo: https://github.com/mourner/suncalc and https://registry.npmjs.org/suncalc/latest
13. caniuse WebGPU global support figure (document says 88.46%) : https://caniuse.com/webgpu ; and pointer lock support (document says 35.13% global, unsupported on iOS Safari/Chrome Android/Samsung): https://caniuse.com/pointerlock
14. Khronos PBR Neutral tone mapper README claims: https://github.com/KhronosGroup/ToneMapping/blob/main/PBR_Neutral/README.md
15. Cloudflare R2 pricing page: egress free, free tier 10 GB storage, 1M Class A, 10M Class B ops: https://developers.cloudflare.com/r2/pricing/
16. WCAG 2.2 target size minimum is 24x24 CSS px (AA) and dragging movements 2.5.7: https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html
17. Noon sun altitude at 12.91N: compute it yourself from first principles (altitude = 90 - |latitude - solar declination|) for declination -23.44 (21 Dec), 0 (equinox) and +23.44 (21 Jun) and compare with the document's 53.7 / 77.1 / 79.5 degrees. Also state on which dates (approximately) declination equals 12.91N.
18. Day length at Bengaluru 21 Dec (document says 11h22m) and 21 Jun (12h53m): https://www.timeanddate.com/sun/india/bengaluru?month=12&year=2026 and ?month=6&year=2026

Finish with a short list of the items that were CONTRADICTED or NOT FOUND, since those will be corrected in the document. Return as your final message (call SubagentHandback only if that tool exists).

## Final report (verbatim)

Five items need a correction: 5, 9, 12, 16 and 17 (11 is also affected). I fetched every page. Item 17 was computed by hand, and the sun-declination dates in it are my own approximation, not sourced.

1. three.js r187: CONFIRMED. The GitHub API gives tag_name r187, published_at 2026-10-30T08:03:18Z. The npm latest is 0.187.0. It has no public date field, only an internal timestamp of about 2026-10-30.

2. WebGPURenderer manual: CONFIRMED. It says "The renderer itself is still in an experimental state…". It describes an automatic WebGL 2 fallback and documents the `forceWebGL: true` option.

3. 3d-tiles-renderer plugin: CONFIRMED. The GLTFExtensionsPlugin constructor accepts `dracoLoader`, `ktxLoader` and `meshoptDecoder`, all defaulting to null. npm latest is 0.5.5. Caveat: `dispose()` calls dispose on the Draco and KTX loaders without a null check.

4. 3d-tiles-renderer LICENSE: CONFIRMED. It is the standard Apache-2.0 text with no added terms. The only trademark wording is the standard section 6. The appendix names Caltech in the copyright line, which is boilerplate.

5. Overture buildings licence and sources: PARTLY CONFIRMED, with one discrepancy.
   - The buildings theme is ODbL.
   - The attribution page lists OSM, Microsoft, Google Open Buildings (CC BY 4.0) and Esri Community Maps (CC BY 4.0). It also lists USGS 3DEP, Vancouver and the Spain IGN.
   - The attribution page says Microsoft is under ODbL, but Microsoft's own README says CDLA Permissive 2.0 (item 9).
   - Correction: don't say Microsoft's licence is ODbL. Say Overture redistributes the theme under ODbL.

6. Copernicus GLO-30 notices: CONFIRMED.
   - Standard notice: "© DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 … provided under COPERNICUS by the European Union and ESA; all rights reserved".
   - For modified data the notice begins "produced using Copernicus WorldDEM-30 © DLR…" and ends with the same "provided under COPERNICUS…" line.

7. Meta/WRI canopy height map: CONFIRMED. The AWS registry lists CC BY 4.0.

8. Google Open Buildings: CONFIRMED. v3 is dual-licensed CC BY-4.0 or ODbL-1.0, at the user's choice. India (IND) is in the v3 country list. The Temporal (2.5D) dataset has the same dual licence and lists IND India.

9. Microsoft GlobalMLBuildingFootprints: CONTRADICTED. The README says "licensed by Microsoft under the CDLA Permissive 2.0". Correction: the licence is CDLA-Permissive-2.0, not ODbL.

10. Google Photorealistic 3D Tiles policy: CONFIRMED.
    - "You must not pre-fetch, index, store, or cache any Content" except under limited conditions in the terms.
    - Offline use is listed among the prohibited non-visualization uses.
    - It says don't "build 3D or terrain models".
    - Overlay objects must not be "extracted, traced, or otherwise derived" from the tiles.
    - Caveat: caching is allowed within the terms and Cache-Control headers. The ban is not absolute.

11. @dimforge/rapier3d: PARTLY CONFIRMED. The version is 0.21.0 and the unpacked size is 4,999,923 bytes, about 5.0 MB. The registry metadata does not list the wasm size, so the 3.08 MB figure is NOT FOUND ON PAGE.

12. SunCalc: PARTLY CONFIRMED.
    - npm latest is 2.1.4.
    - The README says Sun error is about 0.08° in position and about 15 s for rise/set, validated against JPL Horizons and USNO.
    - The README lists BSD-2-Clause.
    - The npm metadata has no licence field, so I did not confirm the licence there.
    - The GitHub page did not state the version number.

13. caniuse: CONFIRMED. WebGPU global support is 88.46%, made up of 86.74% full and 1.72% partial. Pointer lock is 35.13% globally. It is unsupported on Chrome for Android, Safari on iOS and Samsung Internet.

14. PBR Neutral README: CONFIRMED (no specific claims given to check). It says there are no hue shifts and no gamut mapping, assuming Rec. 709 input. Base colours with channels between 0.08 and 0.8 come out as input minus 0.04. The mapping is 1:1 and analytically invertible. Its derivatives are continuous and vanish at the boundaries. It currently supports only two sRGB output flavours. An OpenColorIO config approximates it.

15. Cloudflare R2 pricing: CONFIRMED. Egress is free. The free tier is 10 GB-month of Standard storage, 1M Class A and 10M Class B operations. Standard storage rises from $0.015 to $0.0185 per GB-month. New pay-as-you-go subscriptions pay the higher rate from 1 Jan 2027. Existing ones keep $0.015 until 15 Mar 2027.

16. WCAG: PARTLY CONFIRMED. 2.5.8 Target Size (Minimum) is Level AA at 24x24 CSS px. The 2.5.7 Dragging Movements claim is NOT FOUND ON PAGE. The page only has a "Previous SC" link to it. Cite the 2.5.7 Understanding page instead.

17. Noon sun altitude at 12.91N: the three altitudes match the document, but the declination dates were not in it and I did not source them.
    - 21 Dec, declination -23.44: 90 − (12.91 + 23.44) = 53.65, which rounds to 53.7.
    - Equinox, declination 0: 90 − 12.91 = 77.09, which rounds to 77.1.
    - 21 Jun, declination +23.44: 90 − |12.91 − 23.44| = 79.47, which rounds to 79.5.
    - Declination equals +12.91° when sin λ = sin 12.91° / sin 23.44° = 0.561, so the sun's ecliptic longitude λ is about 34.2° or 145.8°. That gives roughly 24–25 April and roughly 19 August, the zenith-sun days. These dates are my own approximation and I fetched no source for them.
    - Between those dates the sun passes north of zenith at noon.

18. Day length at Bengaluru: CONFIRMED. 21 Dec 2026 is 11h 21m 53s, which rounds to 11h22m. 21 Jun 2026 is 12h 53m 23s, which matches 12h53m.

Items to correct in the document

- Item 9, CONTRADICTED: Microsoft footprints are CDLA-Permissive-2.0, not ODbL. This also affects the Overture line in item 5.
- Item 11, NOT FOUND: the 3.08 MB wasm size is not in the registry metadata. The 5 MB unpacked figure is fine.
- Item 12, NOT FOUND: the npm metadata has no licence field. The README says BSD-2-Clause, so cite the repo.
- Item 16, NOT FOUND: 2.5.7 Dragging Movements is not on the target-size page. Cite its own Understanding page.
- Item 17, dates NOT SOURCED: the document gave no dates for declination 12.91°N, and my approximate dates are unverified.

## Web lookups made (audit trail)

- WebFetch: https://registry.npmjs.org/three/latest
- WebFetch: https://api.github.com/repos/mrdoob/three.js/releases/latest
- WebFetch: https://threejs.org/manual/pages/webgpurenderer
- WebFetch: https://unpkg.com/3d-tiles-renderer@0.5.5/src/three/plugins/GLTFExtensionsPlugin.js
- WebFetch: https://registry.npmjs.org/3d-tiles-renderer/latest
- WebFetch: https://raw.githubusercontent.com/NASA-AMMOS/3DTilesRendererJS/master/LICENSE
- WebFetch: https://docs.overturemaps.org/attribution/
- WebFetch: https://docs.overturemaps.org/guides/buildings/
- WebFetch: https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM
- WebFetch: https://registry.opendata.aws/dataforgood-fb-forests/
- WebFetch: https://sites.research.google/gr/open-buildings/
- WebFetch: https://sites.research.google/gr/open-buildings/temporal/
- WebFetch: https://raw.githubusercontent.com/microsoft/GlobalMLBuildingFootprints/main/README.md
- WebFetch: https://developers.google.com/maps/documentation/tile/policies
- WebFetch: https://registry.npmjs.org/@dimforge/rapier3d/latest
- WebFetch: https://github.com/mourner/suncalc
- WebFetch: https://registry.npmjs.org/suncalc/latest
- WebFetch: https://caniuse.com/webgpu
- WebFetch: https://caniuse.com/pointerlock
- WebFetch: https://github.com/KhronosGroup/ToneMapping/blob/main/PBR_Neutral/README.md
- WebFetch: https://developers.cloudflare.com/r2/pricing/
- WebFetch: https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html
- WebFetch: https://www.timeanddate.com/sun/india/bengaluru?month=12&year=2026
- WebFetch: https://www.timeanddate.com/sun/india/bengaluru?month=6&year=2026
