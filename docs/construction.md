# Construction in Atlas

Open Bengaluru in Fly and choose **Construction demo · East** or **Construction demo · North**. Use the same shortcut in Walk to stand across the road. Near a yard, open Environment and select a stage. Each replay explicitly sets the city date and starts the clock at 10:00 IST at normal speed. Choose Clear to resume after rain. Live time restores the browser clock.

## Evidence and scope

| Classification          | Evidence                                                                                                | What Atlas displays                                                                                                                                     |
| ----------------------- | ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Real infrastructure     | K-RIDE [awarded tenders](https://kride.in/awarded-tender/), entries 95 and 96, checked 20 December 2026 | The Sources panel mentions the dated contracts. There are no inferred progress markers for them.                                                        |
| Procedural construction | Two candidate pads in the HSR district release checked against mapped obstacles                         | Fictional structures and shifts labelled Simulation. A clear footprint in the model cannot establish vacant land or construction permission in reality. |
| Gameplay                | From crane to kerb                                                                                      | A fictional two-view survey unlocked after one mission. A settled camera must face the structure from the air and on foot.                              |

The register records a 26 March 2025 award for package C2B covering four stations on suburban rail corridor 2 and a 22 April 2025 award for C4B covering nine stations on corridor 4. These dates establish procurement history only. Neither record supplied a surveyed work perimeter or a live equipment feed. The demo coordinates do not represent these projects.

## Geometry and motion

The gate centreline is 12 m east of the origin of each 40 × 34 m pad. A gravel apron extends 2.7 m south. The Walk and flight collision index reserves the full fenced yard and apron throughout all stages. This conservative clearance leaves room for the tower. A tipper reverses from the gate apron to the receiving area and returns to the gate on its own access lane. It never joins street traffic. The crane raises a suspended pallet before moving it over the deck. The same pallet makes the return trip. Lift cycles and wheel travel are kinematic. No material inventory or soil deformation is tracked.

East starts on 1 September 2026 and North on 1 December 2026. Each date is fictional. A static preview precedes the foundation, frame and exterior stages of 90 days each. The completed building remains in the fenced handover yard. The simulation runs Monday through Saturday, 08:00–13:00 and 14:00–18:00 IST. Rain parks equipment and removes the crew. The city clock controls pause and playback. Reduced motion keeps poses stationary.

The two sites have disjoint loading radii. The viewer releases assets outside 820 m, limits distant updates to 10 Hz, loads plant within 310 m and adds workers within 145 m. Eco and compact views use one worker, other views use three. Zero population hides the crew. HSR map geometry, search and road routing remain unchanged.

## Reproduction

Use the Atlas pipeline environment. Run the following from the project root.

```sh
(cd pipeline && python worksite.py && python crew.py && python -m unittest construction_test worksite_test crew_test)
pnpm exec vitest run src/features/atlas/construction.test.ts src/features/atlas/engine/worksites.test.ts src/features/atlas/engine/crew.test.ts
ATLAS_RECORD=1 sh e2e/construction.sh /tmp/atlas-worksite-captures
```

Point ATLAS_URL at the running build if it uses a port other than 3130. Use a fresh directory. The browser exercise checks the mission, both pads, all four stages, rain, a phone viewport and failed requests. Review the images for equipment contact and cable continuity. The Python checks cover sampled terrain heights, conflicts with packaged obstacles, rig movement, exported asset parity and deck clearance.

## Validation on 20 December 2026

The production build passed the recorded agent-browser journey at 1280 × 800 and the 390 × 844 layout check. The aerial shot advanced the survey and the Walk shot completed it. North showed foundation work, a rain hold, the exterior replay and completed handover. The final run had no reported browser errors or failed resources. The full test run passed 762 Vitest tests and the targeted pipeline suite passed six tests. Contact checks sample geometry and poses. They cannot rule out every animation intersection.
