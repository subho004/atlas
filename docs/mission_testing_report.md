# Mission verification

Tested 19 December 2026 with agent-browser against the running Atlas scene. Test sessions used development port 3131 and rebuilt production port 3130. The sessions used interface controls and read session storage for assertions. The report covers representative routes through all 11 categories.

| Category     | Played mission              | Evidence                                                                                                                                                                                                |
| ------------ | --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| City         | Coffee on the corner        | In Walk at 19th Main · cafés, 8 m advanced to a pedestrian sighting. The first view stayed empty for 25 seconds. Returning to the tour and replaying Weekday at 08:35 on 18 December 2026 completed it. |
| Architecture | A step up                   | In the initial Fly view at 1100 × 780, clicked roofs at screen positions (210,370) and (178,622). Low then medium passed, with Storey scout +20.                                                        |
| Movement     | A change of perspective     | Started through N, changed camera with B, confirmed lens in session progress.                                                                                                                           |
| People       | Walking together            | 27th Main · shopfronts at 08:35, Group portrait +15.                                                                                                                                                    |
| Wildlife     | Verge patrol and Catnap     | Neighbourhood · verge at 07:15 for a moving dog and 12:30 for the two-step observation.                                                                                                                 |
| Traffic      | Scooter lane                | 27th Main · shopfronts at 08:35, Scooter spotter +15. Also confirmed zero density hides this mission and restoring 100% brings it back.                                                                 |
| Travel       | Three wheels, one seat      | At Auto-rickshaw route, 18:35 Calendar, boarded after Replay, saw the 12 m objective and Rickshaw regular +20.                                                                                          |
| Environment  | First light and Cloud cover | 23:00 gave no credit for 05:00. Reload preserved step two. Setting 06:00 completed the mission. Separately changed Cloudy to Clear.                                                                     |
| Search       | Finish the name             | Searched Urban Va, selected Urban Vault and verified completion on arrival.                                                                                                                             |
| Sound        | Two frequencies             | Played Canopy FM and tuned to Afterglow. The profile retained both search and audio after reload.                                                                                                       |
| Advanced     | The night shift             | Searched urbanvault477, reached Urban Vault 477, set 18:00, switched to Walk, moved 8 m and set 21:00. The session listed night-shift as completed.                                                     |

For street replays use Walk, 18 December 2026, Weekday, Clear, 100% population and Replay. Close the panel and face the street. Density, other actors and visibility affect the time to complete. Mobile checks used Chromium at 390 × 844, including daily picks across five categories. No physical phone or Safari testing was performed.

## Repeatable checks

- Run `pnpm test --maxWorkers=4`. The full suite passed 576 tests across 83 files. Mission tests include 155 per-definition checks and a full ordered evidence traversal with simulated signals. This verifies progression and reward accounting separately from scene production. The live sample does not establish all 155 browser paths.
- Run `sh e2e/missions.sh` against production for camera switching, in-scene navigation, active progress, abandonment and session isolation. Run `pnpm typecheck`, `pnpm lint`, `pnpm format:check` and `pnpm build` for release checks.
- The [quality review](mission_quality_report.md) lists acceptance checks, known approximations and the original catalogue audit.
