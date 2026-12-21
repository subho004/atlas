# Recording Atlas

Start with the [featured Bengaluru shot lists](../../assets/recording-notes/recording-index.md), [initial plan](../initial_plan.txt) and [regional selector](../../src/features/atlas/components/geography.ts). Use a production build with local tiles. The 20 December session ran at localhost port 3130, build `HOs9Y-nQPLiKju6X0WB6t`, Chromium 158 and agent-browser 0.45.0 on macOS. Use separate browser sessions for geography, environment, gameplay and the village. Serialize recordings. Parallel 1080p captures overran the encoder. The delivered films follow HSR's 1440 × 810 frame, with 15 or 20 fps for new video and 30 fps for the archive. Use the manifest for exact dimensions.

## Repeat a location

Use a fresh session. The following shell example saves a new take in a temporary directory. Keep the original media untouched.

```sh
export AGENT_BROWSER_SESSION=atlas-retake
export AGENT_BROWSER_SCREENSHOT_FORMAT=jpeg
export AGENT_BROWSER_SCREENSHOT_QUALITY=92
take=$(mktemp -d)
agent-browser open http://localhost:3130
agent-browser set viewport 1920 1080
agent-browser reload
agent-browser wait --fn '!!document.querySelector("[data-altitude]")&&!document.querySelector("[role=status]")'
agent-browser find role button click --name Environment --exact
agent-browser fill 'input[type=date]' 2026-12-18
agent-browser fill 'input[type=time]' 12:00
agent-browser select '[aria-label=Season]' Winter
agent-browser select 'dialog label.grid select:not([aria-label])' Clear
agent-browser find role button click --name Pause --exact
agent-browser find role button click --name Close --exact
agent-browser press m
agent-browser wait '[data-regions]'
agent-browser snapshot -i
```

Choose South Bengaluru and HSR Layout in Places. Expand the group only if the locality is hidden. Observe the live HUD before proceeding.

```sh
agent-browser wait --fn 'document.body.innerText.includes("77.63746° E") && document.querySelector("[data-altitude]")?.dataset.altitude==="270"'
agent-browser wait 3500
agent-browser screenshot "$take/hsr_layout_district.jpg"
agent-browser set viewport 1440 810
agent-browser wait 2000
agent-browser record start "$take/hsr_descent.mp4" --fps 15
agent-browser wait 1200
agent-browser press 2
agent-browser wait 4500
agent-browser keydown w
agent-browser wait 2500
agent-browser keyup w
agent-browser wait 1500
agent-browser record stop
agent-browser errors
agent-browser close
ffmpeg -v error -xerror -i "$take/hsr_descent.mp4" -f null -
```

For the seven overviews select View and wait for 1,300 m. Press H to hide controls, 4 to move to skyline height, then fly forward and restore the HUD. For ground sessions choose Walk and wait for 1.7 m, dismiss place and suggestion cards, hold W, release, switch with B and walk again. Check the path for obstacles. For the village use Outskirts → Nandi Hills approach. Confirm Nandigunda before descent to 60 m.

## Feature shots

- For traffic use Outer Ring Road at 08:35 IST. At 27th Main repeat the same frontage at 06:25, noon, 17:50 and 21:55. At Agara switch from clear winter to monsoon rain at 15:30. The East worksite uses 10:00. Use the catalogue for individual starting conditions.
- For search use Urban Vault 468 and wait for the destination card. For the auto start on Service Road, hail, select Stanza Living Bilbao House and change camera. For the market task start near 27th Main, take the basket and retreat until the reward appears.
- Keep the cursor and HUD out of scenery shots where practical. Retain menus and confirmation states when documenting interactions. Preserve the continuous encoded stream. Generate separate small previews.

## Review and indexing

Compare the displayed place and coordinates with the selector. For the 84 overview and district images, OCR on the lower HUD checked longitude against the local east offset converted with 77.64 + x / 108540. Inspect OCR errors manually. Sample for flat grey loading areas and inspect contact sheets. Retake ambiguous arrivals with an explicit longitude wait and extra settling time.

Use FFprobe for duration, frame rate and dimensions. Decode each file with FFmpeg in error mode. Inspect a chronological sheet of about twelve frames per film, plus all stills. For new films extract the poster near 62 percent. Preserve the archive posters. Resize previews only. Check every path, SHA-256, thumbnail and caption against the source. Keep CSV, JSON, gallery and catalogues in sync. Open the local HTML in agent-browser, decode all images, seek each video and test filtering, reset and return navigation at desktop and phone widths.
