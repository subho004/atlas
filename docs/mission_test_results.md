# Discovery verification

Tested on 19 December 2026 using agent-browser with the running Atlas app. Run `sh e2e/missions.sh` against production on port 3130 or set ATLAS_URL. The script checks the perspective change, actual Urban Vault 477 result and arrival, reload, abandonment and a fresh session. It reads progress only for assertions.

| Scenario                        | Observed result                                                                                                                                                                                              |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Desktop and 390 × 844 emulation | Started First footsteps, opened the hint, walked 5 m, earned 10 points and inspected the profile. Verified map direction, inline radio objective and abandonment.                                            |
| Search                          | The compact query urbanvault477 found the real Urban Vault 477 record. Arrival earned Place finder.                                                                                                          |
| Live vehicle                    | At Outer Ring Road · buses, 18 December 2026 08:35, Clear, Calendar, 100%, boarded with J. Held W and observed 2, 22, 29 and 30 m. J exit earned First journey and 30 points. This run used a passenger car. |
| Animals and crossings           | At 07:15 Neighbourhood · verge completed Paws and wings. At 08:15 Residential · zebra completed Right of way. Replay also recorded the distinct interaction feature.                                         |
| Clock, rain and persistence     | Set 17:30, reloaded during Blue hour, resumed step two at 20:00. Rain completed First drops.                                                                                                                 |
| Listening                       | Playing Canopy FM completed Tune in. Walking soundtrack advanced after walking, then completed while travelling with playback active. Blocking terrain stopped progress until movement resumed.              |
| Unavailable population          | Moving density to zero removed ride and observation choices. Restored 100% afterwards.                                                                                                                       |
| Production smoke test           | A new browser session had no prior completions. Reload retained the active task, and abandonment cleared it without losing earlier completions.                                                              |

364 tests across 77 Vitest files passed with four workers. The suite covers unavailable features, missing data, failed audio, corrupt sessions, duplicate awards, interrupted trips, off-target events and scripted relocation. Lint, type checks, formatting, production build and dependency audit passed.

These are sampled runs in Chromium. Physical phones, Safari, every catalogue permutation, long sessions and reliable visibility through complex occluders remain unverified. No player-selected ride destination or guaranteed auto dispatch is claimed.
