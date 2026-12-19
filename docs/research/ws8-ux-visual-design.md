# WS8: UX and visual design validation

- Local transcript: `raw/ws8-ux-visual-design.jsonl`
- Tool calls made: 46

## Brief given to the agent

You are workstream WS8 (UX and visual design validation) for Project Atlas: a lightweight, realistic, browser-based 3D recreation of Bengaluru (start: HSR Layout), with aerial flight and first-person walking modes, a shared environment (time defaults to browser-local time, customizable date, season, weather), and a spawn flow (user picks a spawn location or gets a random spawn). The user requires that EVERY theme, design and colour choice be validated against web research (articles, forums, visual references), not chosen from taste. Today is 2026-12-17; record access dates. Research only: write no files, install nothing. Use WebSearch and WebFetch extensively; VERIFIED = you fetched and read the page. Direct URLs only. For images, record the page URL and its licence/copyright status; do not claim to have seen an image you could not load.

Scope (not yours: rendering technique, sim maths):

1. What HSR Layout / Bengaluru street level actually looks like: building colours and materials (painted concrete/plaster, typical heights, flat roofs with water tanks, balconies, signage), road surface and markings, footpaths, trees (rain trees, gulmohar, etc.), light quality by season (summer haze, monsoon overcast, winter) and time of day. Find documented references (urban-design papers, articles, openly licensed photos e.g. Wikimedia Commons, Mapillary licence terms).
2. Realistic vs stylised vs painterly approaches in successful web 3D city projects; what gives the best look per megabyte; user reception (forums, Reddit, HN threads).
3. Tone mapping and grading (ACES vs AgX vs Neutral/Khronos PBR Neutral) and per-time-of-day grading; evidence from three.js docs/discussions.
4. UI theme options for the HUD/controls (at least 3 compared: dark translucent HUD, light, glass), WCAG 2.2 AA contrast over a bright moving 3D background; precedent from map/games/flight-sim UIs; colour tokens with computed contrast ratios (compute them yourself and show the method).
5. Spawn selection UX: search, pick on 2D minimap/aerial view, landmark list, random spawn re-roll, near-me geolocation; privacy and permission handling; behaviour out of coverage area. Precedents (GeoGuessr, Google Earth, Microsoft Flight Simulator, Cesium apps).
6. Touch and desktop control layouts (virtual joystick + look-drag + pinch altitude; WASD + mouse; pointer lock fallback), first-run hints; precedents and accessibility (reduced motion, motion sickness, colour-blind-safe UI).
7. Date/time/season control design: scrubber/dial, "reset to now", season presets for Bengaluru (summer, SW monsoon, NE monsoon, winter) - verify the climatological seasons from IMD or a climate source.
8. Where to place map-data attribution unobtrusively (OSM, imagery) while meeting typical requirements.

Deliverable (cap ~1,800 words, <= ~40 notes). Each note:
[WS8-nn] CLAIM / EVIDENCE: direct URL (accessed date) / STATUS: VERIFIED|UNVERIFIED|ASSUMPTION / LICENCE: image/content licence if any / IMPACT: MVP|Future
Include: a REFERENCE BOARD table (page URL, what it shows, licence status), a PALETTE proposal (scene + UI tokens with hex values, each tied to evidence and with at least two rejected alternatives), contrast table, and a spawn UX recommendation. End with Recommendation (ranked, kill criterion), Rejected alternatives, Gaps, Handoffs to WS2/WS4. Do not present taste as fact.

## Final report (verbatim)

WS8 UX AND VISUAL DESIGN VALIDATION. All pages accessed 2026-12-17. Nothing was written or installed. I could not run code, so the contrast ratios were computed by hand (method below).

RECOMMENDATION (ranked)

1. Scene: use Khronos PBR Neutral tone mapping as the default. Vary the look by time of day with sun colour, exposure and sky, not by swapping operators. Author colours from sampled reference photos, not from taste.
2. UI: use a dark translucent HUD, panel #0F1720 at 80% alpha. Every state also gets an icon or text, never colour alone.
3. Spawn: use a map-first screen with search, a landmark list, "Surprise me" re-roll and an opt-in "Near me" button.
4. Attribution: show a persistent "© OpenStreetMap contributors" credit with an (i) button in the HUD corner, plus a credits entry in the menu.
5. Seasons: four presets based on the IMD calendar, with a "Now" button.

Kill criterion: run a 5-reference-photo A/B of Neutral against AgX, with scene colours sampled from the photos. If testers (n>=5) rate the render as less like the photos in more than half the comparisons, switch to AgX. If any HUD token falls below its target ratio over the worst-case sky, fix the token before shipping.

Big caveat: I found no documented, citable palette for HSR Layout. Every scene hex value below is an ASSUMPTION to be calibrated against the reference board. I could not view any image, so I have seen none of them.

NOTES

[WS8-01] CLAIM: HSR Layout was planned by the Bangalore Development Authority in 1985 on reclaimed Agara Lake land. It has seven sectors in a grid, with main roads running north-south and cross roads east-west, and "wide tree laned roads". The page does not describe building heights or styles.
EVIDENCE: https://en.wikipedia.org/wiki/HSR_Layout (2026-12-17)
STATUS: VERIFIED
LICENCE: text CC BY-SA
IMPACT: MVP (grid street layout, tree-lined roads)

[WS8-02] CLAIM: Commons has an HSR Layout category with 15 files and an "Apartment buildings in HSR Layout" subcategory with 2 files (Creative Residency, 2010).
EVIDENCE: https://commons.wikimedia.org/wiki/Category:HSR_Layout and https://commons.wikimedia.org/wiki/Category:Apartment_buildings_in_HSR_Layout (2026-12-17)
STATUS: VERIFIED for the listing. Licence of the apartment files is UNVERIFIED, because I did not open their file pages.
LICENCE: per file
IMPACT: MVP

[WS8-03] CLAIM: "20th cross, Sector 3, HSR Layout" is by Devender Goyal, taken 11 May 2019, CC BY-SA 4.0. It faces about 266° (west).
EVIDENCE: https://commons.wikimedia.org/wiki/File:20th_cross,_Sector_3,_HSR_Layout,_Bengaluru.jpg (2026-12-17)
STATUS: VERIFIED for metadata. The image itself was not viewed.
LICENCE: CC BY-SA 4.0, credit and share-alike required
IMPACT: MVP

[WS8-04] CLAIM: "Le Rosa Restaurant, 6th sector" is CC BY-SA 4.0, taken 2017-08-25. The description is only "Restaurant in Bangalore", so it is low value as a street reference.
EVIDENCE: https://commons.wikimedia.org/wiki/File:Le_Rosa_Restaurant,_15_the_cross,_6th_sector,_HSR_layout,_Bangalore.jpg (2026-12-17)
STATUS: VERIFIED for metadata. The image itself was not viewed.
LICENCE: CC BY-SA 4.0
IMPACT: Future

[WS8-05] CLAIM: Typical building features are only partly supported. BBMP sanction plans show an overhead tank (OHT), an open terrace, RCC roof slabs, chajjas and concrete-block walls. A search snippet confirms balconies. I found no source for "painted plaster" colours.
EVIDENCE: a BBMP plan found by search, e.g. https://site.bbmp.gov.in/PDF/Plan%20Saction%20Details%20PDF/ADTP%20SOUTH/2020-21/0673_20-21.pdf (2026-12-17)
STATUS: UNVERIFIED (search snippet only; the page was not fetched)
IMPACT: MVP (flat roof with tank and balconies as a modelling assumption)

[WS8-06] CLAIM: Street trees have no single dominant species. Mahogany, Tabebuia (Rosy Trumpet), African Tulip, Rain Tree and Gulmohar are common. Bloom times are spread across the year, and Tabebuia in Cubbon Park blooms in winter. The Commons HSR category includes "Rosy Trumpet Tree.jpg".
EVIDENCE: https://citizenmatters.in/bengaluru-global-street-trees-unique-canopy/ (2026-12-17)
STATUS: VERIFIED
IMPACT: MVP (a mix of 3 to 4 canopy archetypes)

[WS8-07] CLAIM: Citizen-science counts rank Mahogany first (16,313 trees), then Tabebuia rosea (9,690), then Rain Tree (5,828). The dataset is incomplete.
EVIDENCE: search result summarising an opencity.in / IISc dataset, e.g. https://opencity.in/?p=11368 (2026-12-17)
STATUS: UNVERIFIED (snippet only)
IMPACT: Future

[WS8-08] CLAIM: Black asphalt is common in Bengaluru, and BBMP describes concrete "white-topping" as the replacement on major roads. Footpaths on the sampled Tender SURE roads are 2.0 to 5.5 m wide. Kerb paint and lane-marking colours were not found.
EVIDENCE: https://site.bbmp.gov.in/departmentwebsites/Eng/pdf/roles/Salient%20Features%20Roads%20around%20Kalasipalya.pdf (2026-12-17)
STATUS: UNVERIFIED (snippet only). The Swarajya item dated 2026-11-27 about 88 roads is also unverified.
IMPACT: MVP (road grey is an assumption; footpath width 2 m or more)

[WS8-09] CLAIM: IMD seasons as given on Wikipedia: winter Dec-Feb, summer (pre-monsoon) Mar-May, SW monsoon Jun-Sep, post-monsoon (NE) Oct-Nov. The same page says the NE monsoon mainly rains on Tamil Nadu. Other sites vary: one search summary gave Oct-Dec for post-monsoon and Jan-Feb for winter. I could not read the IMD primary source.
EVIDENCE: https://en.wikipedia.org/wiki/Climate_of_India (2026-12-17). The IMD PDF https://mausam.imd.gov.in/bengaluru/mcdata/Bengaluru.pdf (2026-12-17) fetched but was unreadable.
STATUS: VERIFIED (secondary only). Primary IMD source UNVERIFIED.
IMPACT: MVP

[WS8-10] CLAIM: Bengaluru sky by month (WeatherSpark, a modelled-data aggregator, not IMD). The share of time overcast or mostly cloudy is Feb 40%, Apr 65%, May 80%, Jun 92%, Jul 93% (cloudiest), Sep 88%, Oct 73%, Dec 52%. The wetter season runs May 10 to Nov 11, with Sep having the most wet days. Daylight runs 11.4 h (Dec) to 12.9 h (Jun). Hot season is Mar 4 to May 21.
EVIDENCE: https://weatherspark.com/y/108998/Average-Weather-in-Bengaluru-Karnataka-India-Year-Round (2026-12-17)
STATUS: VERIFIED
IMPACT: MVP (weather defaults per season; small sun-path variation)

[WS8-11] CLAIM: I found no source describing summer haze colour. Haze tint is an ASSUMPTION that needs a reference photo.
STATUS: ASSUMPTION
IMPACT: MVP

[WS8-12] CLAIM: PBR Neutral aims to reproduce base colours exactly (for base colours of 0.08 to 0.8 per channel under white light), with no hue shift, and is invertible. It makes no comparison with ACES or AgX.
EVIDENCE: https://github.com/KhronosGroup/ToneMapping/blob/main/PBR_Neutral/README.md (2026-12-17)
STATUS: VERIFIED
IMPACT: MVP

[WS8-13] CLAIM: In the three.js forum thread of Dec 2024 and May 2025: ACES has a distinct look and hues collapse toward bands; AgX is more neutral, can look flatter and suits grading; Neutral "faithfully reproduces colors" (one user found it slightly oversaturated). donmccurdy (a three.js maintainer) said AgX is deliberately low-contrast, a better base for grading, and that three.js's ACES is adjusted for brighter rooms.
EVIDENCE: https://discourse.threejs.org/t/tone-mapping-overview/75204 (2026-12-17)
STATUS: VERIFIED
IMPACT: MVP

[WS8-14] CLAIM: three.js exposes ACESFilmic, AgX and Neutral as `NeutralToneMapping` and so on, but the index page gives no guidance on choosing between them.
EVIDENCE: https://threejs.org/docs/#api/en/constants/Renderer (2026-12-17)
STATUS: VERIFIED
IMPACT: MVP

[WS8-15] CLAIM: I found no evidence on per-time-of-day grading (for example, switching operators at dusk). Varying sun colour and exposure with a fixed Neutral mapper is my ASSUMPTION.
STATUS: ASSUMPTION
IMPACT: MVP

[WS8-16] CLAIM: Reception of a browser OSM city (Streets GL, HN thread, about Jan 2025; the fetched page showed no date). Praised: textures, day and evening lighting. Criticised: sequential loading (over 40 s on one connection), flat-looking buildings where OSM tags are poor, trees blocking lanes, and uneven data. Both Streets GL and Roadarium (an OSM drive sim) are realistic rather than stylised.
EVIDENCE: https://hn.nuxt.dev/item/42626964 and https://discourse.threejs.org/t/roadarium-drive-the-real-streets-of-119-cities-in-your-browser/95169 (2026-12-17)
STATUS: VERIFIED (the Roadarium thread is dated Oct 2026 and is still active)
IMPACT: MVP
Implication: a hand-curated HSR Layout cannot rely on OSM tags alone. Budget for load time. I found no documented "best look per megabyte" comparison, so painterly versus realistic is UNVERIFIED as an approach.

[WS8-17] CLAIM: WCAG text contrast is 4.5:1, or 3:1 for large text (18pt, or 14pt bold). Ratios are not rounded. Text over images with no controlled background fails (F83).
EVIDENCE: https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html (2026-12-17)
STATUS: VERIFIED
IMPACT: MVP

[WS8-18] CLAIM: UI components and state indicators need 3:1 against adjacent colours. Thin lines can render fainter through anti-aliasing.
EVIDENCE: https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html (2026-12-17)
STATUS: VERIFIED
IMPACT: MVP

[WS8-19] CLAIM: Minimum target size is 24x24 CSS px (AA); 44x44 is the AAA level. Any drag function needs a single-pointer, non-drag alternative (SC 2.5.7).
EVIDENCE: https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html and https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html (2026-12-17)
STATUS: VERIFIED
IMPACT: MVP (+/- altitude buttons, a typed time input, tap-to-pick on the map)

[WS8-20] CLAIM: I found no sourced precedent for HUD theme choice in flight sims or games. The three themes are compared by computed contrast only. See the contrast table.
STATUS: ASSUMPTION (precedent not found)
IMPACT: MVP

[WS8-21] CLAIM: Chrome data: 77% of desktop permission prompts appear without a user-intent signal, and only a small share of those are allowed. After an interaction the allow rate is 30%. Use a pre-prompt, ask only on a gesture, and honour permanent denial with settings instructions via the Permissions API.
EVIDENCE: https://web.dev/articles/permissions-best-practices (2026-12-17)
STATUS: VERIFIED
IMPACT: MVP

[WS8-22] CLAIM: Geolocation returns coarse IP/Wi-Fi location fast by default. The error codes are 1 PERMISSION_DENIED, 2 POSITION_UNAVAILABLE and 3 TIMEOUT. The codes come from the spec as recalled by the fetch tool, not from the MDN page text. Geolocation needs a secure context.
EVIDENCE: https://developer.mozilla.org/en-US/docs/Web/API/Geolocation_API/Using_the_Geolocation_API (2026-12-17)
STATUS: VERIFIED (partial)
IMPACT: MVP

[WS8-23] CLAIM: Google Earth's "I'm Feeling Lucky" draws from a curated pool of about 20,000 places, not random globe points. Google reported 190M rolls.
EVIDENCE: search snippets only. The Search Engine Land page returned 403, so I did not read it (https://searchengineland.com/new-google-earth-delivers-guided-tours-3d-images-im-feeling-lucky-feature-273344).
STATUS: UNVERIFIED
IMPACT: MVP (supports a curated random pool)
GeoGuessr, Microsoft Flight Simulator and Cesium spawn UX: no sources found (gap).

[WS8-24] CLAIM: `requestPointerLock()` needs a user gesture. Esc exits it, `pointerlockerror` fires on failure, and `unadjustedMovement` can throw NotSupportedError, so retry without it. The MDN page says nothing about mobile.
EVIDENCE: https://developer.mozilla.org/en-US/docs/Web/API/Pointer_Lock_API (2026-12-17)
STATUS: VERIFIED
IMPACT: MVP (fall back to drag-look)

[WS8-25] CLAIM: `prefers-reduced-motion` is widely available (since Jan 2020). Panning and scaling can trigger vestibular symptoms, so honour it.
EVIDENCE: https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion (2026-12-17)
STATUS: VERIFIED
IMPACT: MVP (disable head-bob, auto-fly and camera easing)

[WS8-26] CLAIM: Motion-sickness thresholds for first-person walking (FOV, bob) and colour-blind prevalence are not sourced. The NEI page I fetched gave no prevalence figures.
STATUS: UNVERIFIED
IMPACT: Future

[WS8-27] CLAIM: Web-map attribution rules. Place it in a corner (lower right is traditional). The wording is "OpenStreetMap" linked to openstreetmap.org/copyright, or "© OpenStreetMap contributors". It may fade after 5 s or on interaction, provided an (i) or About entry stays findable. For games and simulations it can sit on a splash screen, in-game, in credits or in a menu. The guideline does not cover 3D apps directly, so confirm with OSMF.
EVIDENCE: https://osmfoundation.org/wiki/Licence/Attribution_Guidelines and https://www.openstreetmap.org/copyright (2026-12-17)
STATUS: VERIFIED
IMPACT: MVP

[WS8-28] CLAIM: Mapillary images are CC BY-SA by default. Credit the photographer and link the licence. Fetching the Mapillary help page returned 403, so this rests on search snippets. Whether share-alike applies to textures derived from CC BY-SA photos needs legal review.
EVIDENCE: https://help.mapillary.com/hc/en-us/articles/115001770409-Licenses (not read)
STATUS: UNVERIFIED
LICENCE: CC BY-SA
IMPACT: MVP

[WS8-29] CLAIM: Date and time control (scrubber or dial, season chips, "Now") has no sourced precedent. It is my design, driven by the WCAG items above: keyboard and typed-time alternative, 24 px minimum targets.
STATUS: ASSUMPTION
IMPACT: MVP

REFERENCE BOARD

| Page URL                                                                                                        | What it shows                                                           | Licence status                 |
| --------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- | ------------------------------ |
| https://commons.wikimedia.org/wiki/File:20th_cross,_Sector_3,_HSR_Layout,_Bengaluru.jpg                         | Sector 3 street, 2019, facing west. Image not viewed.                   | CC BY-SA 4.0 (verified)        |
| https://commons.wikimedia.org/wiki/File:Le_Rosa_Restaurant,_15_the_cross,_6th_sector,_HSR_layout,_Bangalore.jpg | Restaurant frontage, 2017. Image not viewed.                            | CC BY-SA 4.0 (verified)        |
| https://commons.wikimedia.org/wiki/File:Creative_residency_4-4-2010_5-27-55_PM.jpg                              | HSR apartment block. Image not viewed.                                  | Not checked                    |
| https://commons.wikimedia.org/wiki/Category:HSR_Layout                                                          | 15 files, including parks, "Rosy Trumpet Tree" and Swabhimaan Tree Park | Per file                       |
| https://en.wikipedia.org/wiki/HSR_Layout                                                                        | Park and lake gallery                                                   | Text CC BY-SA; images per file |
| Mapillary HSR sequences                                                                                         | Not located                                                             | Snippet: CC BY-SA, unverified  |

PALETTE PROPOSAL
Scene hex values are ASSUMPTIONS. The only evidence they have is the sky and cloud data in WS8-10 and the tone-mapper behaviour in WS8-12. Calibrate each one by sampling the reference photos.

| Token                                  | Hex     | Basis                                               |
| -------------------------------------- | ------- | --------------------------------------------------- |
| Building wall (light plaster)          | #E4DCCB | ASSUMPTION                                          |
| Building wall (muted ochre/terracotta) | #C9A27E | ASSUMPTION                                          |
| Roof slab and OHT                      | #8F8B84 | RCC/tank per WS8-05; colour assumed                 |
| Asphalt                                | #3B3E42 | WS8-08; colour assumed                              |
| Footpath                               | #A9A59C | ASSUMPTION                                          |
| Foliage                                | #4E6B3A | Tabebuia and Rain Tree mix (WS8-06); colour assumed |
| Winter bloom accent (Tabebuia)         | #E9A6C0 | WS8-06 (bloom in winter); colour assumed            |
| Sky, summer haze                       | #C8D6E2 | Cloud share 35-65% (WS8-10); tint assumed           |
| Sky, SW monsoon                        | #8E9AA3 | 88-93% overcast (WS8-10)                            |

Rejected scene alternatives:

- Saturated pastel "stylised India" blocks. There is no evidence for them, and WS8-12 favours faithful base colours.
- Uniform white or grey OSM boxes. HN users complained that they look flat (WS8-16).

UI tokens. Panel is #0F1720 at 80% alpha (dark HUD).

| Token          | Hex                                         | Role               |
| -------------- | ------------------------------------------- | ------------------ |
| text-primary   | #F2F5F7                                     | main text          |
| text-secondary | #B8C2CC                                     | hints              |
| accent         | #FFC24B                                     | active state       |
| error          | #FF9E94                                     | with icon and text |
| focus          | 2 px #FFFFFF ring plus 2 px #0F1720 outline | focus ring         |

CONTRAST TABLE
Method:

- Relative luminance L = 0.2126R + 0.7152G + 0.0722B, with each channel linearised as ((c/255 + 0.055)/1.055)^2.4.
- Ratio = (L1 + 0.05) / (L2 + 0.05).
- Worst-case backdrop is pure white sky behind the panel.
- Effective panel colour = 0.8 x panel + 0.2 x 255 = (63, 69, 77), L = 0.0585.

| Pair                                                                   | Ratio | Target | Result                                           |
| ---------------------------------------------------------------------- | ----- | ------ | ------------------------------------------------ |
| #FFFFFF on dark worst-case panel                                       | 9.68  | 4.5    | pass                                             |
| #F2F5F7 on dark worst-case panel                                       | 8.84  | 4.5    | pass                                             |
| #B8C2CC on dark worst-case panel                                       | 5.36  | 4.5    | pass                                             |
| #FFC24B on dark worst-case panel                                       | 6.02  | 4.5    | pass                                             |
| #FF9E94 on dark worst-case panel                                       | 4.87  | 4.5    | pass                                             |
| Same dark panel at 72% alpha, #FFFFFF text (worst case 7.21)           | 7.21  | 4.5    | pass, but the amber accent falls to 4.49, a fail |
| Light theme (white at 88% over black, effective #E0E0E0): #1B2430 text | 11.86 | 4.5    | pass                                             |
| Light theme: #0B5CAD accent on #E0E0E0                                 | 5.05  | 4.5    | pass                                             |
| Glass (white at 14% plus blur) over sky #87CEEB, white text            | 1.61  | 4.5    | fail                                             |
| Glass over white sky, white text                                       | 1.00  | 4.5    | fail                                             |
| #7CC4FF focus ring alone vs white sky                                  | 1.88  | 3      | fail, hence the two-tone ring                    |

Rejected UI alternatives:

- Light theme. It passes on contrast but makes a large bright block at night, which is my judgement and not sourced.
- Glass. It fails 1.4.3 over bright sky unless a dark tint is added, at which point it is the dark HUD. The GPU cost of blur over WebGL is unverified.

SPAWN UX RECOMMENDATION

- Screen: a map-first screen with an aerial/2D HSR Layout map, search, a landmark list (Agara Lake, Swabhimaan Tree Park, BDA Complex, by sector) and "Surprise me".
- Tap or click on the map to place the spawn pin, plus keyboard and list alternatives (WS8-19).
- Random spawn: pick from curated walkable points inside coverage (the Google Earth precedent is unverified, WS8-23). Re-roll must not repeat the last pick.
- "Near me": a button only. Show a pre-prompt first, then the browser prompt (WS8-21). Process the result locally and send no coordinates to a server (ASSUMPTION). On denial, show settings instructions.
- Out of coverage: snap to the nearest in-coverage point and say so. Do not show an error.

REJECTED ALTERNATIVES

- AgX or ACES as default: documented desaturation (AgX) or hue banding (ACES), and no evidence they suit this scene (WS8-13).
- A prompt for location on page load (WS8-21).
- Pinch-only altitude control, which breaks 2.5.7 without buttons.

GAPS

- No citable building colours or heights.
- No Mapillary image viewed or licence read.
- No IMD primary source for seasons.
- No precedent found for GeoGuessr, MSFS or Cesium spawn UX.
- No evidence on motion-sickness thresholds, colour-blind prevalence, or the realistic-versus-painterly size trade.
- No image was visually inspected.

HANDOFFS

- WS2 (rendering): default to NeutralToneMapping with an A/B against AgX (kill criterion above). Per-season sun colour and exposure presets. Sky and haze values for WS8-10. Texture budget, because load time was the top complaint (WS8-16).
- WS4 (data and coverage): a coverage polygon for the snap and out-of-coverage behaviour, a curated spawn-point list, an OSM attribution string and licence link, and a legal check on share-alike for any CC BY-SA derived textures.

## Web lookups made (audit trail)

- WebFetch: https://threejs.org/docs/#api/en/constants/Renderer
- WebFetch: https://github.com/KhronosGroup/ToneMapping/blob/main/PBR_Neutral/README.md
- WebFetch: https://mausam.imd.gov.in/imd_latest/contents/pdf/pubbrochures/Climate%20of%20India.pdf
- WebFetch: https://www.openstreetmap.org/copyright
- WebFetch: https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html
- WebSearch: IMD India four seasons winter pre-monsoon southwest monsoon post-monsoon northeast monsoon months Bengaluru climate
- WebSearch: three.js AgX vs ACESFilmic vs Neutral tone mapping discussion color desaturation
- WebSearch: HSR Layout Bengaluru street urban morphology apartments building heights trees footpaths study
- WebSearch: Wikimedia Commons Category HSR Layout
- WebSearch: Mapillary terms licence CC BY-SA imagery attribution requirement
- WebFetch: https://help.mapillary.com/hc/en-us/articles/115001770409-Licenses
- WebFetch: https://discourse.threejs.org/t/tone-mapping-overview/75204
- WebFetch: https://commons.wikimedia.org/wiki/Category:HSR_Layout
- WebFetch: https://en.wikipedia.org/wiki/HSR_Layout
- WebFetch: https://knowindia.india.gov.in/profile/climate.php
- WebFetch: https://osmfoundation.org/wiki/Licence/Attribution_Guidelines
- WebFetch: https://commons.wikimedia.org/wiki/Category:Apartment_buildings_in_HSR_Layout
- WebFetch: https://commons.wikimedia.org/wiki/File:20th_cross,_Sector_3,_HSR_Layout,_Bengaluru.jpg
- WebFetch: https://commons.wikimedia.org/wiki/File:Le_Rosa_Restaurant,_15_the_cross,_6th_sector,_HSR_layout,_Bangalore.jpg
- WebSearch: IMD seasons "northeast monsoon" October December Karnataka Bengaluru "pre-monsoon" March May climate normals Bengaluru
- WebSearch: Bengaluru street trees rain tree gulmohar Tabebuia avenue species survey
- WebFetch: https://en.wikipedia.org/wiki/Climate_of_Bangalore
- WebFetch: https://en.wikipedia.org/wiki/Climate_of_India
- WebFetch: https://citizenmatters.in/bengaluru-global-street-trees-unique-canopy/
- WebSearch: Bengaluru typical residential building look apartments painted plaster flat roof overhead water tank balconies architecture
- WebSearch: Bengaluru Tender SURE roads footpath width black top asphalt markings white kerb painted urban design guidelines
- WebSearch: Hacker News Show HN 3D city browser three.js OpenStreetMap buildings low-poly stylized vs realistic feedback
- WebSearch: Wikimedia Commons Bangalore street apartment buildings Category:Apartment buildings in Bangalore
- WebFetch: https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html
- WebFetch: https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html
- WebFetch: https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html
- WebFetch: https://hn.nuxt.dev/item/42626964
- WebFetch: https://discourse.threejs.org/t/roadarium-drive-the-real-streets-of-119-cities-in-your-browser/95169
- WebFetch: https://developer.mozilla.org/en-US/docs/Web/API/Geolocation_API/Using_the_Geolocation_API
- WebFetch: https://developer.mozilla.org/en-US/docs/Web/API/Pointer_Lock_API
- WebFetch: https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion
- WebSearch: Google Earth "I'm Feeling Lucky" random place Voyager; Microsoft Flight Simulator world map select departure airport spawn UX
- WebFetch: https://maplibre.org/maplibre-gl-js/docs/API/classes/AttributionControl/
- WebFetch: https://www.nei.nih.gov/learn-about-eye-health/eye-conditions-and-diseases/color-blindness/types-color-vision-deficiency
- WebSearch: Bengaluru climate normals IMD Bangalore monthly rainfall October highest September mean max temperature April cloud cover
- WebSearch: MDN or web.dev geolocation permission best practice ask on user gesture not on page load
- WebFetch: https://mausam.imd.gov.in/bengaluru/mcdata/Bengaluru.pdf
- WebFetch: https://web.dev/articles/permissions-best-practices
- WebFetch: https://searchengineland.com/new-google-earth-delivers-guided-tours-3d-images-im-feeling-lucky-feature-273344
- WebFetch: https://weatherspark.com/y/108998/Average-Weather-in-Bengaluru-Karnataka-India-Year-Round
