# Independent review, round 1 (reviewer agent)

- Local transcript: `raw/review-round1-reviewer.jsonl`
- Tool calls made: 34

## Brief given to the agent

You are an independent reviewer. You did not write this document. Do not modify any files, commit or delegate; use the shell only to read files (cat/grep/wc) and to run read-only checks.

Subject: ./docs/technical_research_and_architecture.md (about 17k words, 32 sections): a research-and-architecture plan for Project Atlas, a lightweight, realistic browser 3D recreation of Bengaluru (HSR Layout first, expandable city-wide), two exploration modes (aerial flight, first-person walking) sharing an environment simulation, Next.js 16 frontend (repo at .; read .github/copilot-instructions.md and .github/instructions/*.md for the repo rules), FastAPI backend as a separate repo. This phase is research only: no code. The evidence behind every claim is in ./docs/research/ (ws1..ws9 reports, planner, supervisor notes 01/02; note IDs like [WS2-09] map to notes in those files). The original user plan is ./docs/initial_plan.txt. User requirements: both modes (fly, walk) on desktop and touch; shared environment (browser-local time default, customizable date, season, sun/shadows, weather, wind, water); spawn pick or random; lightweight and cross-device; performance and memory as core; every theme/colour choice web-validated; mandatory licensing review; MVP vs Future separated; document structure of 32 specified sections with Mermaid diagrams and tables; every major decision with rationale; distinguish verified facts from assumptions; direct URLs.

Review critically; do not summarise or approve by default. Check:

1. Claims in the document that are NOT supported by the cited evidence note (open the cited [WSn-xx] note and compare). Sample at least 25 citations across sections, prioritising decisions D1-D12, numbers in the budget table, licence statements, and anything marked VERIFIED. Report mismatches (wrong number, overstated certainty, a claim that the evidence marks UNVERIFIED but the document presents as fact).
2. Internal contradictions between sections (budgets vs pipeline sizes, tier numbers, collider radius, tile counts, licence statements in sections 6 vs 25, time semantics 16 vs 31).
3. Missing datasets, missing architectural components, or missing requirement coverage versus the user requirements above (e.g. shared state across modes, spawn flow, seasons, reflections/water, touch controls, memory budgets, WebGPU fallback, legal review, document sections present and in the specified order).
4. Technical inaccuracies you can identify from your own knowledge (flag as 'from knowledge, unverified'), especially Three.js / 3D Tiles / Next.js 16 / WebGL claims, CSP details, geometry/UV/KTX2 pipeline claims, physics, sun maths (check the noon sun altitude numbers at 12.91N: altitude = 90 - |lat - declination|), WCAG numbers.
5. Licensing problems or unsafe legal statements (anything that sounds like a legal conclusion rather than 'no blocker found in public terms; needs a lawyer').
6. Unnecessary dependencies or complexity; performance and memory bottlenecks not addressed; CesiumJS+Three decision soundness; mobile browser limitations; whether the architecture truly expands beyond HSR.
7. Repo-rule fit: App Router boundaries, feature-first layout, env only via src/lib/env.ts, no NEXT_PUBLIC secrets, server-only DAL.
8. MVP vs Future separation: any MVP task depending on a Future item; task graph cycles.
9. Anything in the document claiming verification that the evidence files do not support.

Do not check URLs yourself (you have no web access); note which claims most need a live URL re-check. Return a prioritised list: CRITICAL (must fix before the doc is credible), IMPORTANT, MINOR. For each: section, exact quote, why it is wrong or unsupported, and the evidence file/line you checked or what is missing, and a suggested correction. Finish with an explicit verdict: which critical issues remain, and what you did not check. Keep the report under ~2,500 words.

## Final report (verbatim)

REVIEW OF ./docs/technical_research_and_architecture.md (line numbers are in that file)

Checks run: read-only only. I read the full doc, .github/copilot-instructions.md, AGENT_GUIDE.md, scripts/data instructions, the supervisor notes and planner, and opened about 45 cited notes in ws1, ws2, ws3, ws4, ws5, ws6, ws7, ws8 and ws9. I recomputed the sun altitudes and the WCAG contrast ratios by script. No repo test, lint or type checks apply because the doc is research only. I checked no URLs.

Sun maths is correct: noon altitude 53.65, 77.09 and 79.47 degrees, with the zenith in late April and mid-August. Contrast ratios at 80% alpha match to within 0.04. Nearly every number I sampled matches its note. That covers the budget table, WS5-01 to 05, WS5-13 to 19, WS2-03, WS2-11, WS2-12, WS4-06 and 07, WS6-07 and 10 to 12, WS9-15 to 20, and the R2/Vercel/CloudFront prices. The problems are internal consistency, overclaims, and requirements the design does not meet.

## CRITICAL

**C1. Sections 6 and 8.1 contradict section 25 on licences, and the MVP pipeline depends on a dataset marked Hold.**

- §25.1 (l.917) says of Google 2.5D Temporal: "Do not ship until the licence page is read again ... Hold". WS9-14 says the licence terms are UNVERIFIED.
- Yet §6 (l.209) lists it as "CC-BY-4.0 or ODbL-1.0 ... V [WS1-07]", role "Fallback height only". §8.1 (l.271) and §9.3 put it in the height chain, and task T4 (l.1031) builds that chain.
- Other §6 rows were never updated after WS9:
  - Meta canopy (l.215) says the "licence name not stated". §25.1 says CC BY 4.0, verified (WS9-17).
  - WorldCover (l.216) says CC-BY-4.0 "(A)", page unreachable. §25.1 says verified (WS9-18).
  - Microsoft footprints (l.210) show CDLA only. §25.1 says the primary pages disagree and to treat it as ODbL.
  - Noto Sans Kannada is "OFL unverified" in §9.8 (l.347) but verified in §25.1 (WS9-26).
  - Copernicus is "Free; redistribution needs notice" in §6 (l.212). §25.1 says commercial use is "not verified" and redistribution of derived tiles needs a lawyer.
- Fix: add a "Hold" gate in §8.1 and §9.3 and remove Google 2.5D from the MVP chain. The chain would then go OSM, then Microsoft, then the prior. Re-sync every §6 status column with §25.

**C2. The legal posture goes beyond the evidence (D4, U6, §25.1, §25.2).**

- D4 states "publish derived data under ODbL" as a decision, and U6 defaults "Accept ODbL publication? Yes". WS9 says "needs a lawyer" and the doc's own §25.9 agrees.
- §25.2 recommends covering "the tiles in the same offer". The tiles embed Copernicus terrain, which carries "all rights reserved" notice terms, plus canopy-derived data. Nothing analyses whether one ODbL offer can cover third-party-licensed components.
- The matrix columns "Commercial OK? Yes" and "Blocker? No" read as conclusions. WS9 only says "no blocker found in the public terms as of 2026-12-17; not legal advice".
- Fix: reword D4 and U6 as "working assumption pending counsel". Add the Copernicus and canopy composition question to §25.9. Prefix the matrix columns with "per public terms read".

**C3. "Expansion city-wide with no renderer change" (§30.3, l.1147; §1) conflicts with the doc's own precision and hierarchy assumptions.**

- §11.4 says float32 is "adequate over ~10 km" and calls it an assumption, untested (WS2-06). Bengaluru is roughly 40 by 30 km.
- The manifest has a per-region `origin` and `tilesetUrl`, so each region is a separate tileset with its own ENU frame. Flying across regions needs origin rebasing or a shared frame. Nothing in §11 or §30.3 describes either.
- LRU byte caps are set per `TilesRenderer` instance (WS5-19). N regions would multiply the tier cap unless caps are shared.
- The §10.1 hierarchy tops out at L0 = 4,096 m. It has no L4 to L6 proxies for city-wide views, yet §30.3 says "city-wide proxies (L0-L2) always available".
- Fix: state a multi-region frame strategy (single frame with camera-relative rebasing), add the upper hierarchy levels, and share one cache. Otherwise say expansion needs runtime work.

**C4. Sun and shadow are not shared across both modes (§12.1 vs §12.3 and §15.5; requirement "sunlight shadow ... physics accurate").**

- §12.1 promises "the shared sun/shadow state stay active in the air". §12.3 and §15.5 give cast shadows only near the player in walk mode. WS4-12 says "No shadows in aerial mode beyond the near ground".
- T1 has no shadows in either mode, and T2 has one 1024 map.
- §15.5 also says "baked AO and sun shading on buildings". Baked directional shading cannot be correct under a user-scrubbed time and date. Only non-directional AO can be baked.
- So in the primary flight mode, low tiers show the sun direction only through light colour. That makes the "shadow direction flips south in May-Aug" gate (P3) untestable by eye there.
- Fix: drop "sun shading" from the baked data. Specify an aerial shadow strategy (a coarse map or terrain-and-building shadow at low resolution on T3 and above). Say plainly which tiers lose cast shadows.

## IMPORTANT

**I1. §25.4 heading "all VERIFIED from raw LICENSE files" is overstated.** The rows themselves say SunCalc's npm licence field was not read (WS9-21), takram is partial (WS9-22), detect-gpu data is unchecked, and the NOTICE and package.json for 3d-tiles-renderer are UNVERIFIED (WS9-20). Shapely's licence is "from memory, not fetched" in WS3-05. Change the heading to "repo LICENSE files read; see per-row caveats".

**I2. §5.6 and D2 misuse the compression evidence.**

- The row "738 MB gzip vs 179 MB Draco" sits under the Meshopt/Draco table. It compares gzip against Draco and never measures meshopt.
- WS5-16 is marked UNVERIFIED overall (vendor figures and an anecdote). D2 still cites "[WS5-16/18]" as a rationale for meshopt decoding faster.
- Fix: label it an unverified vendor figure that does not compare against meshopt. Keep Draco as a bake-off, not a "smaller" claim.

**I3. Tile count and area do not match (§7.1, §10.1, §10.2).**

- The bbox in §7.1 is 12.90-12.93 N by 77.62-77.66 E. That is about 3.3 by 4.3 km, or 14 km². At 512 m it needs roughly 9 by 7 leaves, so about 63.
- §10.1 says "3.5 x 3.5 km", 49 occupied of 64, under an 8 by 8 root. 63 leaves would not fit in an 8-column root.
- The size and byte figures in §10.2 (1-1.5M triangles, 12-20 MB) are derived from 49 leaves.

**I4. Terrain recipe has a gap (D3, §8.2, §13.4).**

- GLO-30 is a 30 m DSM with 4 m LE90. Dense HSR 3- to 5-storey blocks put roof-height bumps into every 30 m cell.
- "Flatten under footprints" on a 20 m output grid cannot isolate single buildings. No bare-earth recovery method is given (morphological filter, road and lake-level anchoring).
- Roads are draped on this terrain, and walking grounds on the terrain BVH. If terrain is wrong, roads and walking are wrong too.
- Note: from knowledge, unverified.

**I5. Shared facade atlas (§9.5, §10.2) is under-specified (from knowledge, unverified).**

- Two problems. (a) If tile GLBs reference an external atlas, each tile's loader may create its own texture object, duplicating GPU memory across about 49 tiles. The T1 texture budget of 64 MB assumes one copy. The doc lists "can tile GLBs use a shared external atlas" only as a spike question.
- (b) "UV into trim cells by bay width" needs tiling inside an atlas cell. Hardware REPEAT cannot do that, so it needs a shader `fract` path. That conflicts with the portable-shader rule and with WebGPU.
- Fix: state the fallback now (a runtime-owned atlas plus a custom material) and size the budget for it.

**I6. Collider data is not budgeted (§14.2).** A "separate simplified collision mesh per tile" is either shipped (so it adds bytes beyond the 150-300 KB leaf budget in §10.2) or rebuilt from the decoded render geometry (so the geometry must stay on the CPU, which adds memory). The estimate of "~100k triangles per tile" also contradicts 12-25k triangles per leaf. T5's outputs ("tiles + tileset.json") don't include collision data.

**I7. Time semantics and URL state conflict (§16.1, §18.2, §28.1).**

- §16.1 makes one UTC instant canonical. §18.2 says the share link carries `t` as "time of day" only, with no date, season or weather.
- The e2e test "URL share link restores state" cannot pass for date, season or weather.
- §2.1 says "default = browser clock", while §16.1 recommends "same instant". A London user would see a local-time label over a night scene by default.
- Fix: put the UTC instant (or date plus time) and season in the URL, and show the Bengaluru time as primary until U4 is answered.

**I8. Task graph hidden dependencies (§27.1, D11).**

- T6's check needs a T5 sample, but T6 lists only "T3, T1".
- T10 (spawn, search, HUD) consumes the search index and spawn list, but T4 and T5 don't produce them, and no task authors the curated walkable spawn pool or the coverage polygon.
- T9 needs collision data (see I6).
- T13 "public beta" is shown as a task, but §P7 requires counsel sign-off first.
- P1 needs "P0 (a)(h)", but the 200-building calibration (h) has no task.
- The pipeline paths (`pipeline/prepare/`, `pipeline/mesh/`) are not in the repo layout in the repo's copilot-instructions. The doc doesn't say which repo or folder holds the Python and Node pipeline, or how that fits the "scripts/ TypeScript, constants-not-args" rule. T1 and T2 are valid `scripts/` entries.

**I9. CSP decision C8 (§18.7, from knowledge, unverified).** A static CSP set via `next.config.ts` for `/` cannot be both strict and nonce-free: Next injects inline bootstrap scripts, so it needs `'unsafe-inline'` or hashes. Supervisor C8 says "hash/'self'", and the doc doesn't flag this. Consider making `/` dynamic with a proxy nonce, or accept `'unsafe-inline'` explicitly.

**I10. Contrast statement incomplete (§23, l.879).** The doc says "At 72% panel alpha the accent falls to 4.49 and fails". My recompute at 72% gives secondary text #B8C2CC 3.98, error #FF9E94 3.62 and accent 4.48. All three fail, not just the accent. The 80% alpha margin on error text (4.85 vs 4.5) is thin, so a single 0.1 shift in panel alpha breaks the AA claim. Raise the panel alpha floor or state all three.

**I11. 25.1 licence matrix omits datasets the doc uses or considers (§6 vs §25).** BBMP/GBA ward boundaries (used for the coverage polygon), Bhuvan, Survey of India and the imagery sources have no matrix row. The planner checklist item 3 wanted Indian government data, imagery and DEMs covered. The HSR coverage polygon (§7.1) depends on a ward-boundary dataset with "no licence provided" on some resources.

**I12. Unnecessary or unresolved dependency (§4).** `@react-three/fiber` is listed ("UI/state only; render loop stays imperative; may be dropped") at +57.7 KB gzip, inside a 350 KB T1 budget. With an imperative leaf and Zustand for UI, R3F adds no capability. Drop it from the stack table, or justify one concrete use.

**I13. Repo-rule fit (§18).**

- The manifest DAL (`api.ts`) is described as "server-only", but its source is a CDN JSON file, not the FastAPI backend that `src/lib/api` is meant to wrap. The manifest URL still needs a server-side env entry in `src/lib/env.ts`, which §18.5 omits ("no secrets", but a non-secret URL still goes through env.ts).
- Hex tokens for the HUD must live in `globals.css @theme`, per the repo rules.
- Otherwise the layout and boundaries fit the rules: feature-first, no `NEXT_PUBLIC` secrets, no top-level hooks or types.

**I14. CI gates are inconsistent or implausible (§9.2, §21.4, P1).**

- P1 passes at "deviation() = 0 on >= 99.5% of polygons", but §9.2 and §21.4 call `deviation()` a hard CI gate (100%).
- §21.4 fails the build if more than 0.5% of buildings use the `prior` height flag. The doc itself says OSM heights are thin, R3 is "High" likelihood, and ML heights are unvalidated in India. That gate would fail every build. Calibrate it after the P0 audit.

## MINOR

- **M1.** §22.1 reconciliation says "16 x 25k < 0.4M". It equals 400k, not less. Also, T2 to T4 tile-LRU caps (160/320/512 MB) are below texture plus geometry budgets (192/384/768 MB) with no note on what the LRU counts.
- **M2.** §7.4 assumes "1-4k mapped trees" for HSR, but WS1-03 gives about 4,000 trees for all of Bengaluru. Label the figure as implausible-high.
- **M3.** §1's decision table lists D1-D7 and D9 only. D11 and D12 in §30.1 have no "rejected alternative", although the planner checklist item 2 requires one for all 12.
- **M4.** §31 item 13, "Reviewer sign-off — See docs/research/ review rounds". No review file exists in docs/research/. The only candidate is `raw/review-factcheck-urls.jsonl`, a URL fact-check transcript. Replace with the actual status.
- **M5.** §12.2 and §23 cite WCAG 2.5.7 (Dragging Movements) for a pinch alternative. Pinch is a multipoint gesture under 2.5.1 (Level A). Cite both (from knowledge, unverified).
- **M6.** §16.3: the Winter, SW monsoon and post-monsoon rows give figures (88-93% overcast, 208 mm September rain) with partial citation. Seasons change only sun and weather; there is no seasonal vegetation or foliage change.
- **M7.** §11.4 gives `errorTarget` for T1, T2 and T4 but not T3.
- **M8.** §24 Pointer Lock row: "Samsung Internet (35.13% global)" reads as if that were Samsung Internet's share; WS5-35 says it is the caniuse global support figure.
- **M9.** §7.3: a 90%/80% kill threshold from five 250 m cells (about 0.3 km², roughly 2% of HSR) is a weak statistical basis. Say so, or widen the sample.
- **M10.** §22.5 doesn't flag that `GLTFLoader` parsing stays on the main thread (WS5-29), so tile arrival can cause jank.

## Verdict

Critical issues remaining: C1 (licence contradictions and a Hold dataset in the MVP chain), C2 (legal wording beyond evidence), C3 (expansion claim vs single-frame and hierarchy design) and C4 (shared sun and shadow requirement not met in flight, plus baked "sun shading"). The doc is not credible on licensing and expansion until these are fixed. I1 through I14 should be fixed in the same pass.

Not checked: any live URL; the raw `.jsonl` transcripts; WS7's reuse-table dates and sizes; the §26 repo licence rows beyond WS7-01, 04, 09, 10, 17 and 18; Three.js r187 API details such as `reversedDepthBuffer` and `GLTFExtensionsPlugin` against source. These need a live re-check: R2 pricing ($0.0185/GB from 2027-01-01), the Overture release id, the Google 2.5D licence, the Copernicus redistribution terms, the Firefox and Safari WebGPU versions, and the Zustand and SunCalc versions (the doc cites npm "latest" values).

## Web lookups made (audit trail)
