# Atlas Walk benchmark

The HSR viewpoints below are repeatable local tests. Use [regional comparisons](bengaluru_quality_tracker.md) for street and aerial checks elsewhere in Bengaluru.

[Open the visual comparison](visuals/realism/index.html) · [Baseline readings](visuals/realism/baseline/run.json) · [Revised readings](visuals/realism/revision/run.json)

The benchmark asks whether a pedestrian standing on an HSR pavement can identify a believable car and a person walking past. At each stop inspect the normal walking view first. Then inspect the same scene at a narrower field of view. Drag the divider, switch between complete images and play both recordings at normal speed.

## Acceptance criteria

An independent visual review assigns each row **0** for absent or broken rendering of an expected feature, **1** for a crude stand-in, **2** for a plausible result at ordinary distance with obvious close-up defects, **3** for convincing detail at both distances and in motion, and **4** for photographic quality across the tested views. If the subject or action cannot be seen clearly enough, leave the row unscored and repeat the capture. Never award points from an empty frame.

Each category needs at least **3 of 4 on every row**. That requires at least 15/20 for each group. A high total cannot offset a visibly broken feature. Ratings are reviewer judgments. They depend on the named shots, not a trained perception model. The performance checks are independent.

## Follow-up mechanics check

[Compare the latest Walk clothing and hair](visual_quality_tracker.md#hair-necks-and-shirts) and [review its performance measurements](implementation_progress.md#pedestrian-fit-and-motion). The original scores and recordings below remain tied to their original release.

[Compare the next pass](visuals/street/index.html) for wet tyre contact, windscreen motion, cornering and shop illumination. The repeatable steering trace uses 19th Main at 11:35 IST, with further setup in [Living City](living_city.md#street-mechanics). Earlier scores below concern the original pair of captures.

## Review on 19 December 2026

**Cars improved from 7 to 10/20. People improved from 9 to 10/20. Both remain below the target.** A reviewer independent of the modelling work compared the same street views and normal-speed recordings. No criterion reached 3. These results describe the visible actions in the four scenes.

[Taxi comparison](visuals/realism/taxi.jpg) · [Face comparison](visuals/realism/face.jpg) · [Crossing sequence](visuals/realism/crossing.jpg) · [Rain clip](visuals/realism/revision/front.mp4)

| Criterion                | Baseline | Revision | What the reviewer could see                                                                                       |
| ------------------------ | -------- | -------- | ----------------------------------------------------------------------------------------------------------------- |
| Body and panels          | 1        | 2        | The bonnet now slopes into the lamps and door seams follow the sides. Several models still share a similar nose.  |
| Glass and cabin          | 1        | 2        | Seats and a right-hand driver appear behind the glass. The driver still looks like a silhouette.                  |
| Tyres and contact        | 2        | 2        | The far wheel is closed. Weak shadows on wet pavement still leave a gap to the eye.                               |
| Paint and lights         | 1        | 2        | Separate lenses and curved painted surfaces replace blocks. Reflections lack local scene detail.                  |
| Rolling                  | 2        | 2        | Spokes rotate in the moving side view. Braking and steering through a full turn were not visible enough to score. |
| Faces and eyes           | 2        | 2        | Shorter necks, softer eyes and lip shading improve the close portrait. Features repeat.                           |
| Hair                     | 1        | 2        | Strands soften the hairline. Dark flecks remain at the temples.                                                   |
| Clothing and accessories | 2        | 2        | Collars, badges and backpacks read clearly. Shirts and fabric folds repeat.                                       |
| Gait and foot planting   | 2        | 2        | The crossing shows successive steps. Ground contact on a detailed kerb or paint line remains unverified.          |
| Gestures and variety     | 2        | 2        | Arm swing is visible. Hands remain rigid and the crossing group carries similar bags.                             |

### Performance on the same route

Each pair is baseline → revision. Calls and triangles are medians of WebGL submissions per frame, including offscreen passes. Heap is used JavaScript memory after one explicit collection. The report checks the separate sample taken before collection against the memory budget.

| Camera         | FPS     | p95 ms      | Calls     | Triangles             | Collected heap MiB | GLB p95 ms  |
| -------------- | ------- | ----------- | --------- | --------------------- | ------------------ | ----------- |
| Service Road   | 60 → 60 | 16.8 → 16.8 | 187 → 187 | 3,511,842 → 3,528,660 | 113 → 117          | 64.3 → 76.6 |
| 17th Cross     | 60 → 60 | 16.7 → 16.7 | 107 → 107 | 1,999,061 → 2,008,179 | 108 → 113          | 60.5 → 64.4 |
| Swabhiman Park | 60 → 60 | 16.8 → 16.8 | 353 → 353 | 7,110,145 → 7,148,149 | 119 → 118          | 68.9 → 68.1 |
| 27th Main      | 58 → 58 | 16.8 → 16.8 | 496 → 496 | 9,906,749 → 9,934,199 | 122 → 121          | 90 → 86     |

Both runs used agent-browser 0.45.0 with Chromium 158. Auto rendered at **1007 × 604** in the 1440 × 864 viewport at the end of each sample. The 45° High inspection images used a **1872 × 1123** canvas. No sustained High frame rate or GPU memory conclusion follows from the Auto measurements.

The budgets are at least 30 FPS, p95 frame time up to 34 ms, 320 calls, seven million triangles, 220 MiB used JS heap and 100 ms GLB p95. Swabhiman Park and 27th Main exceeded both geometry limits in both runs. The other two views passed all six short-run checks. No failed resources or logged browser or WebGL errors appeared. This test cannot determine whether a long visit leaks memory or a distant junction clears.

## Camera and subject requirements

| View                               | Replay seconds            | Required evidence                                                                                                                                              |
| ---------------------------------- | ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Service Road · 12:30 clear         | 2.40, 2.80, 3.20, 5.50    | A taxi at least 450 pixels broadside with two unobstructed wheels. Then a full-body group crossing with shoes and shadows visible.                             |
| 17th Cross · 08:35 rain            | 1.75, 4.20, 7.00          | An approaching car at least 250 pixels wide. Compare successive grilles, glass, drivers and paint.                                                             |
| Swabhiman Park · 17:10 clear       | 1.90, 3.50, 4.65          | Two different approaching people and at least one head over 100 pixels wide. Inspect eyelids, hairline and neck contact.                                       |
| Swabhiman Park · extended          | 7.25, 13.50, 20.00, 21.50 | Inspect the swept fringe in profile, the braid resting on the shoulder, then the front of the office shirt as the group approaches.                            |
| 27th Main shopfronts · 08:35 clear | 1.50, 2.10, 2.70, 5.40    | Passing side profile, shoulders, hands and collar. Use the crossing clip for two steps with visible feet. The closest walker here is cropped below the thighs. |

The revised taxi spans about 600 pixels at 3.20 s and the leading car in rain about 310 pixels at 1.75 s. The approaching woman's head spans about 130 pixels at 4.65 s. The crossing at 5.50 s shows three complete figures. The [sequence](visuals/realism/crossing.jpg) samples the revised clip from 4.5 s at three frames a second. Read across, then down. Select **Inspect detail** in the viewer to enlarge the subject at each opening frame. Change to **Revision** or **Baseline** for an unobstructed view.

Use the original 1440 × 864 pixels for coverage checks. These minima are chosen for this camera setup. The moving taxi and crossing clips do not isolate a brake application or a full turn. Both actions require additional evidence before claiming braking or steering realism.

## Method

- Use the running production application with agent-browser. Each stop gets its own Chromium session, a fresh navigation and a reload. The script selects 18 December 2026, Winter, Weekday, 100% density, first-person Walk, 1.7 m eye height and the saved place. No characters are placed by the test.
- First sample the normal 72° Walk view using Auto quality. Count actual WebGL submissions over 3.5 seconds and record the canvas backing size. Capture a normal screenshot, then request one collection in the test browser. The observed heap and the collected reading answer different questions. This checks short visits. Use the [three-lap tour](implementation_progress.md#final-browser-checks) for retention over location changes.
- Switch to High at 45° for close inspection. Record eight seconds of native movement at 30 fps. Start a separate replay for the stills. The test tab holds animation callbacks and advances the live renderer in 50 ms steps. The duration displayed is elapsed replay input. The simulation interpolates between ticks. Rain, tree motion, streaming and lighting can still differ slightly. The inspector discards this tab after each case.
- Keep the original PNG, MP4 and JSON files in a new directory. The gallery contains JPEG copies of the frames and compressed videos. It does not sharpen, relight or interpolate them. The repeatability check verifies the viewport, timestamps, backing size, clip duration, browser logs and resource checks. A person still needs to confirm framing and rate visible quality.

## Reproduce

Use the repository's pinned dependencies with Node, pnpm, agent-browser, ffmpeg and ffprobe available. With the production build running on port 3130, run the following from the repository root. Use new output folders.

```sh
sh e2e/realism.sh /tmp/atlas-walk-run
node --test e2e/realism-report.test.mjs
node e2e/realism-report.mjs /tmp/atlas-walk-run /tmp/atlas-walk-export
```

Set `ATLAS_URL` to test a different local production server. The report fails on invalid captures, flags missed performance targets in `overBudget` and leaves visual review separate. The gallery reads from `baseline/` and `revision/` relative to its HTML file. Copy the viewer into a fresh directory with those two exported folders for a new comparison.

## References

The [Dzire Tour S](https://kannada.drivespark.com/four-wheelers/2025/maruti-suzuki-dzire-tour-s-launched-rs-6-79-lakh-starting-price-details-048191.html) and [Nexon EV](https://www.cardekho.com/news/electric-cars/future-feature-updates-for-tata-nexon-will-not-be-free-29392.htm) inform the differences in belt lines, lamp placement, roof curvature and wheels. [HSR 27th Main](https://lbb.in/bangalore/shop-at-27th-main-hsr-layout/) and [Bengaluru street life](visual_quality_tracker.md#pedestrians-in-walk) provide local context for clothing and posture. [Rockstar’s public stills](https://www.rockstargames.com/VI/media/screenshots) inform the visual ambition. The vehicle forms and occupants are inferred and use no game assets.
