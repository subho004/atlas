# Independent review, round 2 (reviewer agent)

- Local transcript: `raw/review-round2-reviewer.jsonl`
- Tool calls made: 10

## Brief given to the agent

Round 2 independent review (read-only; do not modify files). Document: ./docs/technical_research_and_architecture.md (Project Atlas research/architecture plan; evidence in ./docs/research/). Round 1 findings are in docs/research/review-round1-reviewer.md and the author claims to have addressed them in this revision. For each of C1-C4 and I1-I14 and M1-M10: grep the document and state RESOLVED, PARTLY or NOT RESOLVED with the quoted new text/line. Then look for NEW problems introduced by the edits (contradictions e.g. tile counts 63 vs 49 elsewhere in the doc, hierarchy table order, section 6 vs 25 licence consistency, stale references to R3F, 'Hold' wording, URL parameters t/s/w vs other sections, task graph T14/T5 cycles, new sections 8.2a and 11.9 numbering). Also check the doc has exactly 32 numbered '## N.' sections in the required order. Finish with an explicit verdict: remaining critical issues (if any) and whether you consider the document acceptable as a research-phase deliverable, noting what remains unverified. Under 1,200 words.

## Final report (verbatim)

ROUND 2 REVIEW (read-only; grep and read of the document, line numbers refer to technical_research_and_architecture.md). No tests, lint or typecheck apply (research doc). I did not check any URL or the raw transcripts.

STRUCTURE: exactly 32 "## N." headings, 1 to 32, in the expected order (l.15 to l.1211). PROBLEM: "### 11.9" (l.456) sits BEFORE "### 11.7/11.8" content ordering, i.e. file order is 11.7, 11.9, 11.8 (11.8 at l.467). Renumber (make the multi-region section 11.8 and Next.js 11.9, then fix the "section 11.9" refs at l.371, l.1175) or move the block after 11.8. 8.2a (l.303) is legal but unusual; fine.

ROUND 1 STATUS

Critical

- C1 PARTLY. Fixed: "Hold" wording is gone. §6 Copernicus (l.212) now "redistribution ... unverified: needs a lawyer"; Meta canopy (l.215) "CC BY 4.0 ... V [WS9-17]"; WorldCover (l.216) verified; Microsoft (l.210) "primary pages disagree"; Noto (l.353) "verified [WS9-26]"; Google 2.5D rows (l.209, l.939) now cite the independent fact-check (`review-factcheck-urls.md` item 8, which does confirm CC-BY/ODbL for Temporal) and say "WS9 could not fetch". Not fixed: §8.1 (l.271) still reads "Google 2.5D / Microsoft ... (licences confirmed in section 25)". Section 25 does not confirm either: Google was unfetched by WS9, Microsoft's pages disagree. §6 still marks Google 2.5D "V (two agents)" while §25.9 item (8) says to re-read its terms. Fix: change l.271 to "licences per public terms, see 25.1; Google 2.5D to be re-read, Microsoft treated as ODbL".
- C2 RESOLVED. D4 (l.1132) "working assumption pending counsel ... lawyer question"; U6 (l.1206) "pending counsel"; §25.1 columns redefined (l.932) "per the public terms WS9 read ... not legal conclusions"; §25.9 item (0) (l.1005) adds the Copernicus/canopy composition question; T13 private staging until P7.
- C3 PARTLY. New §11.9 (l.456-465) gives frame/rebasing options, shared LRU, L4-L6 (l.369), and §30.3 (l.1175) admits the runtime work. Good. Residual: text says "the three additions" (l.465, l.1175) but §11.9 lists four items; and the hierarchy table (l.363) header still says "HSR, 3.5 x 3.5 km" (see N2). Heading numbering issue above.
- C4 RESOLVED. §12.1 (l.479) now says cast shadows in the air are tier-dependent; §15.5 (l.626) has an explicit per-tier shadow table with T3 aerial map; l.628 "baked ambient occlusion only ... directional sun shading cannot be baked". Residual (minor): the quality ladder at l.874-877 does not list the T3 aerial map, so it disagrees slightly with l.626.

Important

- I1 RESOLVED (l.972 heading "repo LICENSE files read; see per-row caveats").
- I2 RESOLVED (l.183 "a vendor figure that does not compare against meshopt; WS5-16 UNVERIFIED"; D2 l.1128 "rests on an unverified vendor/anecdote comparison, hence the Draco bake-off").
- I3 PARTLY. Fixed to ~63 leaves (l.365, l.371, l.375, with the "recomputed" note) with 7x9 cells from the 3.3x4.3 km bbox. Stale: l.363 header "3.5 x 3.5 km"; l.341 "49-63 copies". Cosmetic but it is exactly the contradiction the author was asked to remove.
- I4 RESOLVED (new §8.2a l.303, labelled "from knowledge, unverified", added to the spike list).
- I5 RESOLVED (l.341: runtime-owned single atlas, custom material, `fract()` path, TSL note).
- I6 RESOLVED (l.553: collision sidecar per leaf, 40-100 KB, worker BVH, T5 outputs `collision/*.bin` at l.1059, T9 depends on it; "~100k" figure retracted).
- I7 RESOLVED. l.699: `t` = UTC instant, `s` season, `w` weather, `t` omitted means live; l.638: primary label Bengaluru time. Consistent with 16.1.
- I8 RESOLVED. T6 "T5 sample" (l.1061), T14 (l.1060) produces coverage, spawn pool and search index, T10 depends on T14, T13 private staging, T4 includes the 200-building calibration, pipeline location decided (l.1070). No cycle: T14 depends on T2 only, T5 on T4 and T14, T6 on T5 sample, T4 on T2. P1 "(a)(h)" is covered by T4.
- I9 RESOLVED (l.739 refined; nonce via proxy recommended, decision deferred to P0 spike (f)).
- I10 RESOLVED (l.899 "three tokens fail" at 72%).
- I11 RESOLVED (l.932 note; BBMP/GBA row l.952; Bhuvan/Survey of India l.953; l.219-220).
- I12 RESOLVED (l.111 struck through, D1 "no R3F"; remaining R3F mentions are comparison data, the Zustand pitfalls reference and library feature lists, not stack dependencies).
- I13 RESOLVED (l.731 `MANIFEST_URL` through `env.ts` and `.env.sample`; HUD tokens in `globals.css`).
- I14 RESOLVED (P1 l.1042 99.5% first pass and 100% after fallback; l.821 `prior` share reported, not gated, until the P0 audit).

Minor

- M1 RESOLVED (l.850: 0.4M equal to the limit, so cap leaves or triangles; LRU caps flagged).
- M2 RESOLVED (l.258). M3 RESOLVED (D11 and D12 have _Rejected_, l.1146 and l.1148).
- M4 PARTLY: l.1195 now points to the round-1 file, which exists, and says "round 2 pending". Must be updated after this review.
- M5 RESOLVED (l.487, 2.5.7 and 2.5.1). M6 RESOLVED (l.661). M7 RESOLVED (l.441 T3 12 assumed). M8 RESOLVED (l.913). M9 RESOLVED (l.252). M10 RESOLVED (l.866).

NEW PROBLEMS

- N1. §11 ordering and numbering (above): 11.9 appears before 11.8.
- N2. Stale numbers: l.363 "3.5 x 3.5 km"; l.341 "49-63".
- N3. l.271 "licences confirmed in section 25" is an overclaim (see C1).
- N4. "three additions" versus four listed items (l.465, l.1175).
- N5. Quality ladder l.876 omits the aerial shadow map that l.626 gives T3.
- N6. l.1195 says "addressed in this revision" for all findings, which is slightly generous given N1 to N5.
- Checked and clean: no remaining "Hold" except the BBMP row (l.952, appropriate); §6 vs §25 licence statuses are otherwise consistent; URL params t/s/w/m match l.699 versus §16, §18 and §28 (the e2e share-link test at l.1078 refers to URL state generally; I did not verify it lists date/season/weather explicitly); no task-graph cycles; no hierarchy table order problem (L3, L2, L1, L0, L4-L6 is a deliberate leaf-first order, consistent with how 11.9 refers to it).

VERDICT

- Remaining critical issues: none that invalidate the document. C1 is down to one overclaiming sentence (l.271) plus the unconfirmed Google 2.5D status. C3 is down to numbering and wording nits.
- Acceptable as a research-phase deliverable after a short copy-edit: fix l.271, renumber 11.8/11.9, update the 3.5 km header and the "49-63" text, and change "three" to "four" additions. Update the l.1195 reviewer status.
- Still unverified (the document mostly flags these itself): every live URL; Google 2.5D, Copernicus redistribution and Microsoft licence terms; the Overture release id and R2 pricing; the bare-earth method (8.2a), the shared-atlas fallback, the collision sidecar sizes and the CSP behaviour (from knowledge); all mobile performance numbers (no spikes run, U7); the multi-region frame strategy (untested); the legal posture (needs counsel); India geospatial rules (primary texts not fetched).

## Web lookups made (audit trail)
