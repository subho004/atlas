# Atlas product audit · Bengaluru

20 December 2026 · branch v2 · application revision 8655af4 · documentation and browser evidence only

**Fix the ride controls before adding another transport feature.** City Intelligence intercepts the centre of the brake control at all four tested problem widths. At 840, 1280 and 1440 px it also covers Exit. Keyboard boarding rescued an actual auto journey. The auto reached its destination but stopped on crossing stripes. These are distinct input and routing problems.

[See the obstruction](evidence/vehicles/S12.jpg) · [Inspect the arrival](evidence/vehicles/S16.jpg) · [Watch movement](evidence/characters/S09.mp4) · [Watch flight](evidence/gameplay/flight.mp4) · [Start with the ranked backlog](FEATURE_IMPROVEMENT_BACKLOG.md)

## Scope and method

Assess whether Atlas supports credible city exploration from district scale to an individual doorway. The supervisor traced existing documentation and code, exercised the local production application with agent-browser, reran failures and consolidated parallel street, competitive, open-source, inventory and architecture reviews. Two independent reviewers challenged duplicate ideas, evidence and feasibility. See [responsibilities and decisions](AGENT_FINDINGS.md).

The main comparison used noon Clear at 270 m over 12 neighbourhoods. Supplementary runs covered a 1300 m regional overview, the city map, Nandi approach, two regional walks, HSR close-ups, weather, dawn to night, construction, intelligence, movement, missions, audio and transport. Tests used desktop Chromium with widths from 320 to 1440 px. Geographic context, simulated activity, user actions and measured rendering cost are different kinds of evidence. All results below are sample-specific.

| Deliverable                                                                                                         | Result                                                                                                                                                                              |
| ------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Current feature inventory](CURRENT_FEATURE_INVENTORY.md)                                                           | 100 capability families. 76 visually observed, of which 56 fully verified for the stated action, 18 partial, one prototype and one broken input path. 24 without a runtime verdict. |
| [Functional audit](FUNCTIONAL_AUDIT.md) and [street evidence](STREET_EVIDENCE.md)                                   | 40 workflows attempted including failures and partial results. W01–32 and ST1–8.                                                                                                    |
| [Visual audit](VISUAL_AUDIT.md) and [evidence index](EVIDENCE_INDEX.md)                                             | 109 full-frame screenshots, two short recordings, 15 JSON measurements.                                                                                                             |
| [Competitive analysis](OPEN_WORLD_COMPETITIVE_ANALYSIS.md) and [feature matrix](ATLAS_COMPETITOR_FEATURE_MATRIX.md) | 15 named comparisons across eight games and seven platforms or tools. 28 capability rows.                                                                                           |
| [Open-source research](OPEN_SOURCE_RESEARCH.md) and [source register](RESEARCH_REFERENCES.md)                       | 33 repository evaluations including maintenance, terms, adoption risks and alternatives. Counts overlap the platform set.                                                           |
| [Technical opportunities](TECHNICAL_OPPORTUNITIES.md) and [performance baseline](PERFORMANCE_BASELINE.md)           | One Cesium world with stronger tile checks, local collision, curb and destination contracts. Five measured steady views.                                                            |
| [Coverage and gaps](TEST_COVERAGE_AND_GAPS.md)                                                                      | Device, static deployment, long-running traffic, data validation and other open checks.                                                                                             |
| [Improvement backlog](FEATURE_IMPROVEMENT_BACKLOG.md) and [delivery roadmap](ROADMAP.md)                            | 36 recommendations, weighted across ten dimensions, with costs, risks and acceptance tests.                                                                                         |

## Decisions

| A · Fix | B · Improve | C · Add | D · Replace | E · Research | F · Simplify |
| ------: | ----------: | ------: | ----------: | -----------: | -----------: |
|       4 |          21 |       5 |           1 |            3 |            2 |

| P0 critical | P1 highest impact | P2 important | P3 differentiators | P4 experimental |
| ----------: | ----------------: | -----------: | -----------------: | --------------: |
|           1 |                11 |           16 |                  6 |               2 |

### Top 20 by tier and weighted score

1. AT01 · P0 · Uncover ride controls
2. AT06 · P1 · Budget the entire approach to street level
3. AT05 · P1 · Make junctions legible at every height
4. AT03 · P1 · Keep drop-offs clear of crossings
5. AT07 · P1 · Ground the third-person stride
6. AT12 · P1 · Measure retained neighbourhood state
7. AT10 · P1 · Explain assisted mission travel
8. AT02 · P1 · Restore jump after camera clicks
9. AT08 · P1 · Vary frontage by building use
10. AT11 · P1 · Expose selected place and final approach
11. AT09 · P1 · Recover park canopy and paths
12. AT04 · P1 · Stop at the visible shop threshold
13. AT22 · P2 · Separate data dates from scene time
14. AT21 · P2 · Simplify the radio dial
15. AT20 · P2 · Explain search matches
16. AT15 · P2 · Separate rain depth from whiteout
17. AT17 · P2 · Give waiting pedestrians a destination
18. AT19 · P2 · Make traffic queues testable
19. AT23 · P2 · Check tile integrity before streaming
20. AT27 · P2 · Audit transit walking connections

### What to deliver first

1. **Restore reliable control.** Reserve ride HUD space and return focus to movement after pointer camera selection. Regression-test mixed keyboard and pointer use plus the radio panel. A camera control retaining Space is distinct from a broken jump.
2. **Measure while moving.** Steady views reached 60 FPS. The desktop shopfront submitted about 12.18 million triangles per frame including offscreen and shadow passes. Collected heap rose 11.75 MiB in three laps. Neither measurement settles sustained device safety. Profile cold descents, retained state and traffic conflicts before increasing density.
3. **Make arrival believable.** Share crossing and curb geometry between paint, walking and vehicle stops. Preserve the selected destination and indicate when a region change puts the player back in Fly. Align the camera stop with the visible door. A short successful ride does not prove citywide access.
4. **Improve identity at two scales.** At eye level prioritize varied business frontages, foot contact and readable waiting poses. At altitude preserve canopy mass, ramp separation, roof scale and shoreline transitions. Measure with matched views.
5. **Build distinct experiences on verified data.** A local notebook could pair a discovery with time, viewpoint and source vintage. Connect a short auto ride to a mapped metro gate, add one fictional shop interaction and offer a guided shore walk. Keep assisted and continuous journeys distinct. Treat Nandi as an approach until coverage, terrain and access are validated.

The strongest opportunity is to let someone understand a real neighbourhood by travelling through it, then revisit the same street with its data sources visible. Keep the single scene, offline preprocessing and local-first missions. No evidence here warrants replacing the renderer or treating generated activity as observed city data.
