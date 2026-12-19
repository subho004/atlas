# Recording index

Captured on **19 December 2026** on localhost. Film 07 uses `b943e83` (build `NPrNj8Gpze1Z2qltfZTaQ`) with the supplemental place index. The other films use `4640f1a`. The dates and times seen in Environment are simulation settings in IST.

| Film                                                                       | Duration | Resolution | Review                       |
| -------------------------------------------------------------------------- | -------- | ---------- | ---------------------------- |
| [01-district-tour.mp4](../videos/overview/01-district-tour.mp4)            | 1:55     | 1440 × 810 | Decoded and visually sampled |
| [02-four-views.mp4](../videos/world-exploration/02-four-views.mp4)         | 1:19     | 1440 × 810 | Decoded and visually sampled |
| [03-street-rhythms.mp4](../videos/living-city/03-street-rhythms.mp4)       | 1:47     | 1440 × 810 | Decoded and visually sampled |
| [04-auto-ride.mp4](../videos/transportation/04-auto-ride.mp4)              | 1:10     | 1440 × 810 | Decoded and visually sampled |
| [05-first-badges.mp4](../videos/missions/05-first-badges.mp4)              | 1:00     | 1440 × 810 | Decoded and visually sampled |
| [06-light-and-rain.mp4](../videos/environment/06-light-and-rain.mp4)       | 1:18     | 1440 × 810 | Decoded and visually sampled |
| [07-place-finder.mp4](../videos/place-search/07-place-finder.mp4)          | 0:50     | 1440 × 810 | Decoded and visually sampled |
| [08-lakeside-radio.mp4](../videos/advanced-features/08-lakeside-radio.mp4) | 0:54     | 1440 × 810 | Decoded and visually sampled |

## 01 · Across HSR Layout

00:00 Open on the loaded district. Press 4 and H for the skyline. Fly forward, restore controls and press 3. Around 00:24 switch to the pilot. Visit 19th Main Road and land. Switch to the hiker, move through Swabhiman Park and choose Agara Lake · swim. Around 01:36 return to Fly and set 17:35.

**Scope.** The upper view reveals the finite edge of the district. Inferred buildings and people can intersect. The intersection and park are separate tour stops.

## 02 · Four ways to see the street

At 14:10 fly forward in first person, then enable Third-person flight. Select 60 m, toggle Gravity and hold E to recover. Fly forward and press B to return to first person. Choose Walk and open 19th Main Road. Step sideways and forward, crouch, enable Third-person walking, walk across the zebra markings and return to first person. Visit Swabhiman Park, move and switch views.

**Scope.** The first landing is in a narrow gap. Use the 19th Main tour to reach the open crossing. Camera clearance and pedestrians can interrupt the follow view. Both camera states and coordinate changes were checked in Fly and Walk.

## 03 · From rush hour to the park

In Walk at 08:35, start at Outer Ring Road · buses. Visit Service Road · crossing and change Weekday to Weekend. Replay and watch the junction. Visit 27th Main · shopfronts. Switch back to Weekday at 16:05. Choose Swabhiman Park, drag from (750, 390) to (728, 482) and replay. Visit Neighbourhood · verge at 07:15 and Residential · zebra at 08:15.

**Scope.** Look for the dog around 00:52 and cattle around 01:41. Encounters and timing vary. Close pedestrian passes can clip the camera. These samples do not establish that a particular driver yielded.

## 04 · An auto ride and the Yellow Line

Start in Walk at Outer Ring Road · buses at 08:35. Open the tour, replay Street life, step forward and choose Auto when it appears. Choose destination → Short ride. Change view with B and watch 63 m left fall to 56 m, then Arrived. Exit to the pavement. At about 00:54 the film cuts to Fly at Yellow Line · viaduct at 08:37. Inspect estimated departures and resume 1× time to watch the train move.

**Scope.** The auto trip runs continuously. The metro shot is a separate location, not a transfer or passenger ride. Schedules are simulated. Availability depends on traffic. If no auto is nearby, try Replay or another time.

## 05 · Three first badges

Start at 12:30. Open Missions and start A change of perspective. Press B and watch for New perspective. Start A name on the map, open Places and enter urbanvault477. Select Urban Vault 477. Reopen Missions, start First footsteps, land in Walk and walk 5 m. Return to the mission list.

**Scope.** The session recorded lens, find and steps. The rewards are 10, 15 and 10 points. Progress belongs to this tab. Some cards require scrolling in the catalogue.

## 06 · One crossing, four skies

At 19th Main Road in Walk, start on 18 December at 12:22. Change the date to 21 June and observe the change of season. Select 17:35 Clear, 19:30 Clear and 15:20 Rain. Take Agara Lake Trail, choose 16:00 Cloudy and increase the wind slider to 18 m/s. Hide the HUD.

**Scope.** The date change also changes the weather preset. This is a visual comparison under different conditions, not an isolated measure of solar angle or wind speed.

## 07 · Finding Urban Vault 468

At 15:20 in Fly, open Places, enter Urban Vault, then Urban Vault 468. Select the exact result and open Details & sources. Switch to Walk, search for `urbanvault468` and press Enter. Inspect the result again at street level.

**Scope.** [Listing sources](../../data/README.md#supplemental-pins) put this branch in Parangi Palaya, Sector 2. Atlas shows the approximate Cityinfo pin at 12.91136° N, 77.64964° E. Street numbers differ across listings. The camera lands on a nearby walkable surface. No entrance or façade has been verified.

## 08 · Radio on the lakeshore

At Agara Lake Trail at 15:20 open Radio, press Play, tune to Terrace Jazz and favourite it. Pause, switch to FM, play and advance to 92.7. Pause and minimize. Select Agara Lake · swim. Hold W toward shore until the readout changes from Floating through Wading to walking height, then switch cameras.

**Scope.** The player labels the music as Atlas originals. The frequencies are a guide to Bengaluru stations. No live broadcast, USB input or audio is included. Lake depth is estimated.

## How to repeat the recordings

1. Follow the [local setup](../../README.md#quick-start), build once and serve with `pnpm start --port 3130`. This avoids development overlays. Use a WebGL 2 browser. The original build identifier was `BvzbOjxtPjALSa3MKAfw8`.
2. Use a single agent-browser session at a time. Start each scene after tiles have settled. Use a fresh session for the first badges and radio favourites. Keep a separate temporary directory for raw MP4s.
3. The default controlled setup was 18 December 2026, Winter, Clear and Weekday with the unmodified population slider. Set the listed clock in Environment. The overview uses the running browser clock at the start. Weather and calendar choices in the clips are deliberate changes.
4. Follow each shot list above through the controls. A location name means **HSR Layout → named tour**. Allow 2–4 seconds to read panels and 4–10 seconds for movement. Traffic and suggestions can differ. Inspect visible outcomes before moving on.
5. Use agent-browser 0.45.0 and FFmpeg 9.1 or compatible versions. This example demonstrates the camera switch. Record the remaining steps before stopping.

```sh
export AGENT_BROWSER_SESSION=atlas-demo
agent-browser open http://localhost:3130
agent-browser set viewport 1440 810
agent-browser wait --fn 'document.querySelector("[data-altitude]") && !document.querySelector("[role=status]")'
agent-browser wait 3000
agent-browser record start /tmp/atlas-demo.mp4 --cursor --fps 30
agent-browser keydown w
agent-browser wait 3000
agent-browser keyup w
agent-browser find role button click --exact --name 'Third-person flight'
agent-browser wait 2500
agent-browser record stop
agent-browser errors
agent-browser console
agent-browser close
```

## Review and export

Inspect both the exit status and the file. A successful interaction can still leave an incomplete recording. Keep the browser encoder clear of CPU-heavy background work. Use the [browser scenarios](../../e2e/) to check comparable results.

```sh
ffmpeg -i /tmp/atlas-demo.mp4 -an -c:v libx264 -preset fast -crf 22 -maxrate 3800k -bufsize 8000k -movflags +faststart /tmp/review.mp4
ffprobe -v error -show_entries stream=codec_name,width,height,avg_frame_rate,duration /tmp/review.mp4
ffmpeg -v error -xerror -i /tmp/review.mp4 -f null -
ffmpeg -i /tmp/review.mp4 -vf "fps=1/3:round=up,scale=224:126,tile=5x10:padding=1" /tmp/review-%02d.jpg
```

Each local MP4 played in Chromium through agent-browser and reached the end after seeking to the final half second. The review also uses full-stream decoding, chronological frame samples from beginning to end, targeted stills and browser outcomes. Sampling can miss brief glitches. The recording rate describes the file, not the instantaneous WebGL render rate. There is no audio track or added soundtrack.

Film 04 joins the first 53.65 seconds of the auto take to the first 16 seconds of the viaduct take, with both clips at normal speed. For compact source recordings, keep the original H.264 stream by substituting `-c:v copy` for the encoder and rate options. The thumbnails are single frames scaled to 640 × 360. In-game menus and field text were left intact. Raw takes, local browser state, log files and contact sheets are excluded from the repository.
