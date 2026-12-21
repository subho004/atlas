# Atlas research audit trail

These reports describe the original HSR research phase. The [Bengaluru guide](../README.md) links to the current renderer, datasets and supported regions.

Everything behind `docs/technical_research_and_architecture.md`. The Markdown files contain the research briefs and final reports. Raw transcripts stay local in `raw/` because they include session and machine details.

| File                                               | What it is                                               |
| -------------------------------------------------- | -------------------------------------------------------- |
| `00-planner.md`                                    | Planner: workstreams, reviewer checklist                 |
| `ws1-geospatial-data.md`                           | Agent 1: Bengaluru/HSR data sources                      |
| `ws2-engine-rendering.md`                          | Agent 2: 3D engine and rendering                         |
| `ws3-procedural-generation.md`                     | Agent 3: procedural generation pipeline                  |
| `ws4-physics-environment.md`                       | Agent 4: physics and environment                         |
| `ws5-performance-cross-device.md`                  | Agent 5: performance, memory, devices                    |
| `ws6-frontend-backend-architecture.md`             | Agent 6: Next.js, FastAPI, storage, hosting              |
| `ws7-open-source.md`                               | Agent 7: open-source projects                            |
| `ws8-ux-visual-design.md`                          | UX, spawn flow, colour and theme validation              |
| `ws9-legal-licensing.md`                           | Legal and licensing consolidation (not legal advice)     |
| `01-supervisor-gate1.md`, `02-supervisor-gate2.md` | Supervisor decisions and conflict rulings                |
| `review-factcheck-urls.md`                         | Independent fact-check of 18 key claims                  |
| `review-round1-reviewer.md`                        | Independent reviewer, round 1 (4 critical, 14 important) |
| `review-round2-reviewer.md`                        | Round 2 (no remaining critical issues; nits fixed)       |
| `raw/*.jsonl`                                      | Local transcripts excluded from Git                      |

Evidence IDs like `[WS5-16]` in the main document point to numbered notes in these files. Researchers' page reads were summarised by a smaller model, so VERIFIED means fetched and read, not byte-checked.

## User decisions (2026-12-17)

U1 personal project; U2 free tier only; U3 standard 2026 phones and laptops (T1 dropped); U4 real instant; U5 stylised-realistic, photoreal long-term; U6 everything in this repo and website; U7 P0 spikes approved. Applied in section 31.1 of the main document.
