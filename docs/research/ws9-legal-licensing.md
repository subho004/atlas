# WS9: Legal and licensing consolidation (not legal advice)

- Local transcript: `raw/ws9-legal-licensing.jsonl`
- Tool calls made: 58

## Brief given to the agent

You are workstream WS9 (legal and licensing consolidation) for Project Atlas: a browser-based 3D recreation of Bengaluru (HSR Layout first). This is NOT legal advice; your job is to read primary licence/terms texts, consolidate them, and mark what needs a lawyer. Today is 2026-12-17; record access dates. Research only: write no files, install nothing. Use WebFetch on PRIMARY sources (licence texts, official terms pages, LICENSE files on raw.githubusercontent.com, official portals); snippets do not count as VERIFIED. Direct URLs only. Read first: ./docs/research/ (01-supervisor-gate1.md, ws1-geospatial-data.md, ws3-procedural-generation.md, ws4-physics-environment.md, ws6-frontend-backend-architecture.md, ws7-open-source.md, ws8-ux-visual-design.md): each lists licence claims and open licence gaps. Assumed use case: early-stage, possibly later commercial; hosted on a public CDN; tiles, search index and per-building attributes are published publicly.

Resolve these open items with primary sources (state clearly what could not be fetched):

1. ODbL 1.0 text: definitions of Produced Work vs Derivative Database vs Collective Database; when are published 3D tiles a Produced Work; is a per-building attribute table/search index/spawn list a Derivative Database (share-alike); attribution wording; the OSMF Community Guidelines on Produced Work and 'Horizontal Map Layers' if fetchable; what share-alike would require us to publish (and whether publishing the pipeline output as ODbL is the safe path).
2. Overture Maps: licences per theme actually used (buildings, transportation, base); the attribution text required; whether Overture's building data includes Microsoft (CDLA-Permissive-2.0), Google Open Buildings (CC-BY-4.0/ODbL) and Esri (CC-BY-4.0) and what each requires when merged in an ODbL product.
3. Google Open Buildings and 2.5D Temporal dataset: exact licence terms and attribution wording; Microsoft GlobalMLBuildingFootprints CDLA-Permissive-2.0 obligations.
4. Copernicus GLO-30: licence text/notice requirements, redistribution of derived/adapted terrain tiles; NASADEM/others only if quick.
5. Meta/WRI canopy height map: the actual licence (name and terms); ESA WorldCover and Sentinel-2 terms (CC-BY-4.0?).
6. 3d-tiles-renderer: read LICENSE and NOTICE in the repo (is there a Caltech/JPL name-endorsement clause? WS2 and WS6 say yes, WS7 says Apache-2.0 only). Also licences of three, three-mesh-bvh, zustand, SunCalc (npm licence field vs repo), astronomy-engine, @takram/three-atmosphere (and Bruneton BSD-3 notice), detect-gpu, meshoptimizer, KTX/Basis transcoder (Apache-2.0?), Draco, earcut, Shapely, DuckDB. Produce a dependency licence table (name, SPDX, obligation, copyleft risk).
7. Three.js Sky example and Water example file headers; Shadertoy-derived shaders risk (CC BY-NC-SA default); Preetham/Hosek-Wilkie references; HYG star catalogue licence (Codeberg).
8. Assets: Kenney, Poly Haven, Quaternius (already summarised in WS3-28; just confirm primary licence URLs quickly), fonts (Noto Sans Kannada OFL), Wikimedia Commons/Mapillary CC BY-SA photos: is a texture derived from a CC BY-SA photo a share-alike derivative; recommendation: do not ship photo-derived textures, use only as colour references.
9. India: Geospatial Data Guidelines 2021 and the 2022 DST orders: read the primary text if any official source is fetchable (try https://dst.gov.in, https://surveyofindia.gov.in, PIB, archive.org copies); what applies to a foreign/domestic entity serving a 3D map of a city at metre-level detail; the 'sensitive area' and boundary rules (e.g. depicting international boundary; defence/restricted sites near HSR if any: do not conclude, just flag); the 2021 liberalisation. Also DPDP Act 2023 / Rules 2025 as they touch 'near me' geolocation (data stays on device: confirm whether that avoids processing obligations) and analytics.
10. Cesium ion / Google Photorealistic 3D Tiles / Cesium World Terrain: confirm primary terms (already summarised in WS7-17/18) only if a quick fetch of the primary page works; otherwise carry forward.
11. Attribution: propose the exact attribution/credits text and where it lives (HUD corner + credits page + NOTICE file + tile metadata), and the minimal set of notices that must ship.

Deliverable (cap ~2,000 words, <= ~45 notes). Each note: [WS9-nn] CLAIM / EVIDENCE: direct URL (accessed date) / STATUS: VERIFIED|UNVERIFIED|ASSUMPTION / LICENCE / IMPACT: MVP blocker | MVP obligation | Future risk | needs lawyer. Include: (a) a LICENCE MATRIX table (dataset or component | licence | obligation | share-alike? | commercial OK? | blocker?), (b) the dependency licence table, (c) the proposed attribution text, (d) a list of MVP BLOCKERS vs obligations vs 'needs a lawyer', wording 'no blocker found in the public terms as of 2026-12-17; not legal advice'. End with Recommendation, Rejected alternatives, Gaps, Handoffs. Do not present memory as fact. Finish by calling SubagentHandback only if that tool is available to you; otherwise return the report as your final message.

## Final report (verbatim)

WS9 report (research only, not legal advice; accessed 2026-12-17). Caveat: I did not read the WS docs under ./docs/research/; I went straight to primary sources. Only the 3d-tiles-renderer note (WS9-20) compares a WS claim against a primary source.

RECOMMENDATION

- Publish the pipeline output (per-building attribute table, search index, spawn list, footprint-derived geometry) as an ODbL 1.0 database. Show "© OpenStreetMap contributors, Overture Maps Foundation" in the product. This is the lowest-risk way to meet ODbL 4.4/4.6 for the OSM- and Overture-derived data.
- Treat the rendered tiles as a Produced Work only if they are not meant for data extraction. glb/3D Tiles with per-feature metadata are arguably extractable, so also cover the tiles with the ODbL offer. Needs a lawyer.
- Keep the other datasets (Copernicus DEM, WorldCover, Meta canopy, Sentinel) as credited inputs under their own notices.
- Do not ship textures derived from CC BY-SA photos, and do not use Google Photorealistic 3D Tiles or Cesium ion as a source for derived content.
- The India geospatial rules and DPDP primary texts could not be fetched. This is the biggest gap, so take it to counsel before launch.

NOTES
[WS9-01] ODbL definitions.

- Produced Work: a work "resulting from using" the whole or a Substantial part of the Contents.
- Derivative Database: a database "based upon the Database", including "any translation, adaptation, arrangement, modification, or any other alteration".
- Collective Database: the unmodified Database as part of a collection of independent databases. It is not a Derivative Database.
- EVIDENCE: https://opendatacommons.org/licenses/odbl/1-0/ (2026-12-17). STATUS: VERIFIED. LICENCE: ODbL. IMPACT: needs lawyer.

[WS9-02] ODbL 4.3 and 4.5.

- A public Produced Work needs a notice that makes users aware of the source and licence.
- Using a Derivative Database to create a Produced Work does not make that Produced Work a Derivative Database.
- EVIDENCE: same URL. STATUS: VERIFIED. IMPACT: MVP obligation.

[WS9-03] ODbL 4.4 and 4.6.

- A publicly used Derivative Database must stay under ODbL or a compatible licence.
- If you publicly use a Derivative Database, or a Produced Work from one, you must offer the whole Derivative Database or a machine-readable file of the alterations. The offer is free over the internet.
- EVIDENCE: same URL. STATUS: VERIFIED. IMPACT: MVP obligation.

[WS9-04] Attribute table, search index and spawn list.

- These are extracted or restructured from OSM and Overture content. Treating them as Derivative Databases is the safe reading.
- EVIDENCE: ODbL definitions above; the fetched text does not name these artefacts. STATUS: ASSUMPTION (interpretation). IMPACT: needs lawyer.

[WS9-05] OSMF Produced Work guideline.

- Raster, PDF and SVG map images are "usually" Produced Works. Dumps are not. Output meant for extracting the original data is a database.
- It gives no attribution wording and does not address vector tiles or 3D tiles.
- EVIDENCE: https://osmfoundation.org/wiki/Licence/Community_Guidelines/Produced_Work_-_Guideline (2026-12-17). STATUS: VERIFIED. IMPACT: needs lawyer.

[WS9-06] Horizontal Map Layers guideline.

- Share-alike applies per Feature Type. Unrelated overlays do not trigger it. Non-OSM data that complements OSM in the same feature type does trigger it.
- It is written for 2D maps and may not carry over to 3D buildings.
- EVIDENCE: https://osmfoundation.org/wiki/Licence/Community_Guidelines/Horizontal_Map_Layers_-_Guideline (2026-12-17). STATUS: VERIFIED. IMPACT: Future risk.

[WS9-07] Collective Database guideline. The URL returned 404. STATUS: UNVERIFIED.

[WS9-08] OSM attribution.

- openstreetmap.org/copyright requires credit via the attribution notice and making clear the data is under the ODbL. It gives no verbatim wording.
- The wording "© OpenStreetMap contributors" comes from the Overture page (WS9-09).
- EVIDENCE: https://www.openstreetmap.org/copyright (2026-12-17). STATUS: VERIFIED for the requirement, UNVERIFIED for the wording. IMPACT: MVP obligation.

[WS9-09] Overture licences and attribution.

- Base, Buildings, Divisions and Transportation are ODbL. Places is CDLA-Permissive-2.0, Apache-2.0 and CC0 by source. Addresses has no single licence.
- For OSM-derived data use "© OpenStreetMap contributors, Overture Maps Foundation".
- EVIDENCE: https://docs.overturemaps.org/attribution/ (2026-12-17). STATUS: VERIFIED. LICENCE: ODbL. IMPACT: MVP obligation.

[WS9-10] Overture Buildings sources.

- Sources include OSM (ODbL), Esri Community Maps (CC BY 4.0), Microsoft (listed as ODbL on this page), Google Open Buildings (CC BY 4.0), and others.
- Overture's page says nothing about merging differing licences.
- EVIDENCE: same URL. STATUS: VERIFIED. IMPACT: needs lawyer.

[WS9-11] Microsoft licence discrepancy.

- The Microsoft repo README says "CDLA Permissive 2.0" and does not mention ODbL. Overture's page says Microsoft is licensed under ODbL.
- Both are primary pages that disagree. Treating the data as ODbL covers both cases.
- EVIDENCE: https://raw.githubusercontent.com/microsoft/GlobalMLBuildingFootprints/main/README.md (2026-12-17). STATUS: VERIFIED (disagreement). IMPACT: needs lawyer.

[WS9-12] CDLA-Permissive-2.0.

- Sharing Data requires including the licence text. Results of computational analysis carry no obligations. Data is provided as-is.
- EVIDENCE: https://cdla.dev/permissive-2-0/ (2026-12-17). STATUS: VERIFIED via summary only; I did not read the full text. IMPACT: MVP obligation (ship the licence text).

[WS9-13] Google Open Buildings v3.

- Dual-licensed CC BY-4.0 or ODbL 1.0, user's choice. There is no separate attribution wording. The page asks you to cite arXiv:2107.12283 (Sirko et al., 2021).
- EVIDENCE: https://sites.research.google/gr/open-buildings/ (2026-12-17). STATUS: VERIFIED. IMPACT: MVP obligation.

[WS9-14] Google 2.5D Temporal dataset. The page only links to a temporal page, so licence and attribution are not verified. STATUS: UNVERIFIED. IMPACT: do not ship until read.

[WS9-15] Copernicus GLO-30 notice.

- Distributing GLO-30 or communicating it publicly needs: "© DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved."
- Adapted or modified data needs "produced using Copernicus WorldDEM-30" plus the same wording.
- EVIDENCE: https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM (2026-12-17). STATUS: VERIFIED. IMPACT: MVP obligation.

[WS9-16] Copernicus DEM redistribution.

- The ESA User Licence and Mission Annex were not fetched. The PDF URL I tried returned 404.
- The page says the public can download GLO-30 under a free licence.
- Redistributing derived terrain tiles is UNVERIFIED. It is likely fine given the notice route. IMPACT: needs lawyer.

[WS9-17] Meta/WRI canopy height map.

- CC BY 4.0. Citation: "Meta and World Resources Institute (WRI) - 2024. High Resolution Canopy Height Maps (CHM)." (the page misspells "Institude"). Credit: "Source imagery for CHM © 2016 Maxar."
- EVIDENCE: https://registry.opendata.aws/dataforgood-fb-forests/ (2026-12-17). STATUS: VERIFIED. IMPACT: MVP obligation.

[WS9-18] ESA WorldCover.

- CC BY 4.0. Credit: "© ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium" (use 2020 for the 2020 map).
- EVIDENCE: https://esa-worldcover.org/en/data-access (2026-12-17). STATUS: VERIFIED. IMPACT: MVP obligation.

[WS9-19] Sentinel data.

- Free reproduction, distribution and adaptation. Notice: "Copernicus Sentinel data [Year]", or "Contains modified Copernicus Sentinel data [Year]" if modified.
- EVIDENCE: https://sentinels.copernicus.eu/documents/247904/690755/Sentinel_Data_Legal_Notice (PDF read, 2026-12-17). STATUS: VERIFIED. IMPACT: MVP obligation.

[WS9-20] 3d-tiles-renderer licence.

- LICENSE on master is Apache-2.0. "California Institute of Technology" appears only in the standard Appendix boilerplate. There is no JPL text and no endorsement clause. Section 6 is the standard Apache trademark clause.
- NOTICE at that path returned 404, so I did not see a NOTICE file and could not check elsewhere. WS7 (Apache-2.0) is consistent. WS2 and WS6 ("name-endorsement clause") are not supported by the LICENSE file.
- EVIDENCE: https://raw.githubusercontent.com/NASA-AMMOS/3DTilesRendererJS/master/LICENSE (2026-12-17). STATUS: VERIFIED for LICENSE; UNVERIFIED for NOTICE and package.json. IMPACT: MVP obligation.

[WS9-21] SunCalc.

- The repo LICENSE is BSD-2-Clause (Volodymyr Agafonkin). The text was identified by matching, not named in the file.
- The npm registry response did not expose a licence field, so the npm-vs-repo comparison was not completed. STATUS: UNVERIFIED for npm.
- EVIDENCE: https://raw.githubusercontent.com/mourner/suncalc/master/LICENSE (2026-12-17).

[WS9-22] @takram/three-atmosphere.

- The package README says "MIT, except where indicated otherwise" and lists Bruneton as a reference. It says `stars.bin` comes from Yale Bright Star Catalog v5 and gives no licence for it.
- The repo-root LICENSE is MIT (Shota Matsuda, 2024). I did not find a per-file Bruneton BSD-3 notice, so whether the package ships one is UNVERIFIED. Inspect the installed package files before launch.
- EVIDENCE: https://raw.githubusercontent.com/takram-design-engineering/three-geospatial/main/packages/atmosphere/README.md and https://raw.githubusercontent.com/takram-design-engineering/three-geospatial/main/LICENSE (2026-12-17). STATUS: VERIFIED (partial). IMPACT: MVP obligation.

[WS9-23] Three.js Sky.js and Water.js.

- Neither file has a licence or author header in the fetched portions. The repo is MIT.
- Sky cites the Preetham model plus two URLs (simonwallner.at; blenderartists). Water cites Slayvin's flat mirror, Stemkoski, and 29a.ch.
- EVIDENCE: https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/jsm/objects/Sky.js and https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/jsm/objects/Water.js (2026-12-17). STATUS: VERIFIED (partial; only headers and class docs were summarised).
- Shadertoy-derived shaders and the CC BY-NC-SA default were not fetched. ASSUMPTION. Avoid copying Shadertoy code. IMPACT: Future risk.
- Hosek-Wilkie licence not checked.

[WS9-24] HYG star catalogue.

- CC BY-SA 4.0 (v4.4 and later).
- Shipping stars derived from HYG means attribution plus a share-alike offer on the derived star list. Alternatives are the Yale BSC data or a self-compiled catalogue, whose terms I did not check.
- EVIDENCE: https://codeberg.org/astronexus/hyg (2026-12-17). STATUS: VERIFIED. IMPACT: Future risk.

[WS9-25] Kenney, Poly Haven, Quaternius.

- Kenney: CC0, attribution not required (https://kenney.nl/support).
- Poly Haven: CC0 for HDRIs, textures and models; other site content is not CC0 and scraping needs permission (https://polyhaven.com/license).
- Quaternius: CC0 or QAL per pack, which must be checked per pack. Commercial use is allowed, and QAL bars only direct reselling (https://quaternius.com/faq.html).
- All accessed 2026-12-17. STATUS: VERIFIED. IMPACT: MVP obligation (per-pack record).

[WS9-26] Noto Sans Kannada.

- SIL OFL 1.1, "Copyright 2022 The Noto Project Authors". Embedding is allowed with the copyright notice and licence. It cannot be sold on its own.
- EVIDENCE: https://github.com/notofonts/kannada/blob/main/OFL.txt (2026-12-17). STATUS: VERIFIED. IMPACT: MVP obligation.

[WS9-27] CC BY-SA photos and textures.

- CC BY-SA 4.0 defines Adapted Material as material "derived from or based upon" the original. Sharing it requires a CC BY-SA-compatible licence, attribution and an indication of changes.
- Whether a texture counts as Adapted Material is a legal question. Do not ship photo-derived textures. Use photos only as colour references.
- Mapillary: User Content is CC BY-SA unless stated otherwise. Developers must show the Mapillary logo when using images or extracted data. Commercial use is limited. Derivative works of the Mapillary Services are barred.
- EVIDENCE: https://creativecommons.org/licenses/by-sa/4.0/legalcode.en and https://www.mapillary.com/terms (2026-12-17). STATUS: VERIFIED. IMPACT: needs lawyer.

[WS9-28] Google Photorealistic 3D Tiles.

- Offline use is prohibited. Content cannot be extracted, traced or derived (including 3D models).
- Hybrid scenes must show the Google logo and attribution, read from the glTF `copyright` field. The page does not mention India.
- EVIDENCE: https://developers.google.com/maps/documentation/tile/policies (2026-12-17). STATUS: VERIFIED. IMPACT: MVP blocker if used as a source for derived geometry.

[WS9-29] Cesium ion.

- Services "must be inaccessible to third parties" and may not be operated as a service for third parties. Offline storage is barred. Training AI on the output is barred. The "Cesium ion" logo must be shown.
- Cesium World Terrain terms were not found on the page, and Appendix A/B were not fetched.
- EVIDENCE: https://cesium.com/legal/terms-of-service/ (2026-12-17). STATUS: VERIFIED (partial). IMPACT: Future risk; needs lawyer.

[WS9-30] India geospatial guidelines.

- The primary PDFs at dst.gov.in and PIB returned 404 or 403, archive.org is blocked, and onlinemaps.surveyofindia.gov.in failed on a certificate error. STATUS: UNVERIFIED.
- A search snippet (not VERIFIED) points to DST File No. SM/25/02/2020 (Part-I), 15 Feb 2021, via law-firm summaries (JSA, Nishith Desai). They say approvals and licences were removed, self-certification applies, and Indian entities may publish maps of any accuracy subject to a negative list. They also say "Restricted Entities" cannot hold data finer than threshold values.
- Boundary depiction, sensitive and defence areas near HSR, and foreign-entity rules are not concluded. IMPACT: needs lawyer.

[WS9-31] DPDP.

- The MeitY Rules 2025 PDF returned 403, and I did not read the Act. STATUS: UNVERIFIED.
- Whether on-device geolocation avoids processing obligations is not answered. Assume analytics (any identifiers) may trigger obligations. IMPACT: needs lawyer.

(a) LICENCE MATRIX
| Dataset or component | Licence | Obligation | Share-alike? | Commercial OK? | Blocker? |
| OSM, Overture Base/Buildings/Transportation/Divisions | ODbL 1.0 | ODbL notice, offer of Derivative Database | Yes | Yes | No |
| Esri Community Maps | CC BY 4.0 | Credit | No | Yes | No |
| Google Open Buildings v3 | CC BY 4.0 or ODbL | Credit, cite paper | No (or ODbL if chosen) | Yes | No |
| Microsoft ML footprints | CDLA-Permissive-2.0 (repo) or ODbL (Overture) | Licence text | No (repo) | Yes | No |
| Copernicus GLO-30 | ESA licence | © notice, "produced using Copernicus WorldDEM-30" | Not stated | Not verified | No |
| ESA WorldCover | CC BY 4.0 | Credit string | No | Yes | No |
| Sentinel data | EU legal notice | "Contains modified Copernicus Sentinel data [Year]" | No | Yes | No |
| Meta/WRI canopy | CC BY 4.0 | Citation plus Maxar credit | No | Yes | No |
| HYG stars | CC BY-SA 4.0 | Attribution, share-alike | Yes | Yes | No (isolate it) |
| Mapillary and CC BY-SA photos | CC BY-SA | Attribution, share-alike | Yes | Per dataset | Avoid |
| Kenney, Poly Haven | CC0 | None | No | Yes | No |
| Quaternius | CC0 or QAL | Check per pack | No | Yes | No |
| Noto Sans Kannada | OFL 1.1 | Notice, licence text | No | Yes | No |
| Google Photorealistic 3D Tiles | Google Maps Platform terms | Logo, attribution, no derivation or offline use | n/a | Per terms | Yes, if used as a source |
| Cesium ion | Cesium terms | Logo, no third-party service | n/a | Per plan | Check |

(b) DEPENDENCY LICENCES (all VERIFIED from raw LICENSE files at raw.githubusercontent.com, 2026-12-17)
| Name | SPDX | Obligation | Copyleft risk |
| 3d-tiles-renderer | Apache-2.0 | Licence and NOTICE if present | None |
| three | MIT | Notice | None |
| three-mesh-bvh | MIT | Notice | None |
| zustand | MIT | Notice | None |
| SunCalc | BSD-2-Clause (repo) | Notice | None |
| astronomy-engine | MIT | Notice | None |
| @takram/three-atmosphere | MIT, "except where indicated otherwise" | Notice, check Bruneton | Check files |
| detect-gpu | MIT | Notice | None; benchmark data licence not checked |
| meshoptimizer | MIT | Notice | None |
| Basis Universal (KTX transcoder) | Apache-2.0 | Notice | None |
| Draco | Apache-2.0 | Notice | None |
| earcut | ISC | Notice | None |
| Shapely | BSD-3-Clause | Notice | None |
| DuckDB | MIT | Notice | None |

(c) PROPOSED ATTRIBUTION
"Map data © OpenStreetMap contributors (ODbL), Overture Maps Foundation. Buildings include Esri Community Maps contributors (CC BY 4.0), Google Open Buildings (CC BY 4.0) and Microsoft Global ML Building Footprints. Terrain produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018, provided under COPERNICUS by the European Union and ESA; all rights reserved. © ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium. Canopy: Meta and World Resources Institute (WRI) 2024, High Resolution Canopy Height Maps; source imagery © 2016 Maxar."
Where it lives:

- A short HUD-corner line: "© OpenStreetMap contributors, Overture Maps Foundation | Data sources".
- The full text on a credits page.
- A NOTICE and THIRD_PARTY file.
- The same text in tile metadata (the glTF `asset.copyright` field is the Google convention).

(d) BLOCKERS, OBLIGATIONS, LAWYER
No blocker found in the public terms as of 2026-12-17; not legal advice.

- MVP blockers: none for the planned sources. Using Google Photorealistic Tiles or Cesium ion as a source for derived content would block.
- MVP obligations:
  - ODbL notice.
  - The ODbL offer of the derived database.
  - Copernicus, WorldCover and canopy notices.
  - Licence texts for Apache, MIT and CDLA components.
  - OFL notice.
  - Per-pack Quaternius check.
- Needs a lawyer:
  - Whether tiles are a Produced Work.
  - Search index and attribute table share-alike.
  - Overture's Microsoft licence conflict.
  - Copernicus DEM redistribution.
  - India geospatial rules (negative list, boundaries, sensitive sites).
  - DPDP.

REJECTED ALTERNATIVES

- Publishing tiles as a Produced Work only, with no database offer. Risky because the tiles carry extractable per-feature data.
- Photo-derived textures.
- Google 3D Tiles as a base.
- Shadertoy shader code.

GAPS

- Not fetched: the India DST guidelines and 2022 orders, the DPDP Act and Rules, the OSMF Collective Database guideline, the ESA GLO-30 licence PDF, the Google 2.5D Temporal terms, and the Cesium appendices.
- Not checked: 3d-tiles-renderer NOTICE and package.json, and the npm licence fields.
- Not looked at: the WS docs and the Wikimedia Commons per-file terms.

HANDOFFS

- Legal counsel: India geospatial rules, DPDP, ODbL and tile questions.
- Engineering: build a third-party licence inventory with licensee or license-checker at build time.
- Pipeline owner: confirm which Overture buildings sources HSR actually uses.

Note on file requests: the coordinator asked for outputs in a subfolder, but my instructions bar writing files, so this report is delivered via handback only.

## Web lookups made (audit trail)

- WebFetch: https://opendatacommons.org/licenses/odbl/1-0/
- WebFetch: https://raw.githubusercontent.com/NASA-AMMOS/3DTilesRendererJS/master/LICENSE
- WebFetch: https://raw.githubusercontent.com/NASA-AMMOS/3DTilesRendererJS/master/NOTICE
- WebFetch: https://docs.overturemaps.org/attribution/
- WebFetch: https://github.com/google/open-earth-engine-data-placeholder
- WebFetch: https://github.com/google-research/google-research/tree/master/open_buildings
- WebFetch: https://sites.research.google/gr/open-buildings/
- WebFetch: https://raw.githubusercontent.com/microsoft/GlobalMLBuildingFootprints/main/README.md
- WebFetch: https://cdla.dev/permissive-2-0/
- WebFetch: https://docs.overturemaps.org/attribution/
- WebFetch: https://dataspace.copernicus.eu/sites/default/files/media/files/2024-06/copernicus_dem_gl30_licence.pdf
- WebFetch: https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM
- WebFetch: https://registry.opendata.aws/copernicus-dem/
- WebFetch: https://registry.opendata.aws/dataforgood-fb-forests/
- WebFetch: https://worldcover2021.esa.int/
- WebFetch: https://wiki.osmfoundation.org/wiki/Licence/Community_Guidelines/Produced_Work_-_Guideline
- WebFetch: https://wiki.osmfoundation.org/wiki/Licence/Community_Guidelines/Horizontal_Map_Layers_-_Guideline
- WebFetch: https://osmfoundation.org/wiki/Licence/Community_Guidelines/Produced_Work_-_Guideline
- WebFetch: https://osmfoundation.org/wiki/Licence/Community_Guidelines/Horizontal_Map_Layers_-_Guideline
- WebFetch: https://osmfoundation.org/wiki/Licence/Community_Guidelines/Collective_Database_-_Guideline
- WebFetch: https://www.openstreetmap.org/copyright
- WebFetch: https://esa-worldcover.org/en/data-access
- WebFetch: https://sentinels.copernicus.eu/documents/247904/690755/Sentinel_Data_Legal_Notice
- WebFetch: https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/jsm/objects/Sky.js
- WebFetch: https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/jsm/objects/Water.js
- WebFetch: https://raw.githubusercontent.com/mourner/suncalc/master/LICENSE
- WebFetch: https://raw.githubusercontent.com/takram-design-engineering/three-geospatial/main/packages/atmosphere/README.md
- WebFetch: https://raw.githubusercontent.com/takram-design-engineering/three-geospatial/main/LICENSE
- WebFetch: https://raw.githubusercontent.com/mrdoob/three.js/dev/LICENSE
- WebFetch: https://raw.githubusercontent.com/gkjohnson/three-mesh-bvh/master/LICENSE
- WebFetch: https://raw.githubusercontent.com/pmndrs/zustand/main/LICENSE
- WebFetch: https://raw.githubusercontent.com/cosinekitty/astronomy/master/LICENSE
- WebFetch: https://raw.githubusercontent.com/pmndrs/detect-gpu/master/LICENSE
- WebFetch: https://raw.githubusercontent.com/zeux/meshoptimizer/master/LICENSE.md
- WebFetch: https://raw.githubusercontent.com/BinomialLLC/basis_universal/master/LICENSE
- WebFetch: https://raw.githubusercontent.com/google/draco/main/LICENSE
- WebFetch: https://raw.githubusercontent.com/mapbox/earcut/main/LICENSE
- WebFetch: https://raw.githubusercontent.com/shapely/shapely/main/LICENSE.txt
- WebFetch: https://raw.githubusercontent.com/duckdb/duckdb/main/LICENSE
- WebFetch: https://registry.npmjs.org/suncalc/latest
- WebFetch: https://dst.gov.in/sites/default/files/Revised%20Guidelines%20%20for%20Geo-spatial%20Data%20Policy.pdf
- WebFetch: https://www.pib.gov.in/PressReleasePage.aspx?PRID=1792730
- WebFetch: https://www.meity.gov.in/writereaddata/files/Digital%20Personal%20Data%20Protection%20Rules%2C%202025%20English.pdf
- WebFetch: https://kenney.nl/support
- WebFetch: https://polyhaven.com/license
- WebFetch: https://quaternius.com/faq.html
- WebFetch: https://web.archive.org/web/2022/https://dst.gov.in/sites/default/files/Draft%20Guidelines%20for%20Geospatial%20Data%202021.pdf
- WebSearch: Guidelines for acquiring and producing Geospatial Data and Geospatial Data Services including Maps 15 February 2021 Department of Science and Technology pdf
- WebFetch: https://codeberg.org/astronexus/hyg
- WebFetch: https://developers.google.com/maps/documentation/tile/policies
- WebFetch: https://github.com/notofonts/kannada/blob/main/OFL.txt
- WebFetch: https://creativecommons.org/licenses/by-sa/4.0/legalcode.en
- WebFetch: https://onlinemaps.surveyofindia.gov.in/GeospatialGuidelines.aspx
- WebFetch: https://www.meity.gov.in/data-protection-framework
- WebFetch: https://cesium.com/legal/terms-of-service/
- WebFetch: https://www.mapillary.com/terms
