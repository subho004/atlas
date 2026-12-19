# Atlas

Explore a 4.096 km square centred on HSR Layout, Bengaluru, from the air or on foot. This is a local visual reconstruction for exploration. Building footprints, roads and lakes come from geographical data. Most heights and street-level details are estimates.

## Run locally

Use Node 24 and pnpm 11.20.0 with a WebGL 2 browser.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open [Atlas](http://localhost:3000). For a production run use `pnpm build && pnpm start`. The site includes the HSR release. Dev and build stage the installed Cesium distribution under the ignored `public/cesium/` directory. Dev, build and tests also stage a local SQLite index under `.atlas/` from the included [Bengaluru place release](data/README.md). Allow about 260 MiB for the index. No API keys, Python or separate database service are required to explore. Next fetches Geist during the build.

## Explore

- **HSR Layout** (M) opens [place discovery](docs/place_search_implementation.md). Search Bengaluru businesses, addresses or streets, filter by map area or choose **Find on map** to browse within 500 m. Use the arrow keys and Enter to visit. Results outside the HSR scene include coordinates and a map link. **Surprise me** chooses a local tour.
- **Fly** uses WASD, Shift for speed, Q/E for down/up, drag to look, right-drag to pan and wheel or pinch for altitude. Tap a roof to inspect its height source. Use the compass to face north.
- **Flight camera** (B) switches between first person and the Kestrel pilot. Right-drag in third person to orbit. Move forward or drag normally to return behind the pilot. Select the height readout or press 1–4 to fly to 15, 60, 245 or 700 m above terrain. Release climb or descent to hover. G toggles a gravity drop. Apply thrust to recover. Roof and terrain clearance take priority over the selected level.
- **Walk** lands on a nearby clear road or path. Drag to look, or double-click to lock the mouse and press Escape to release. Use the joystick on touchscreens. Press B or tap the camera to follow the hiker. Right-drag to orbit. Buildings, railings, lamp posts and tree trunks block movement. Use Shift to sprint, Space to jump, C to crouch and F to toggle mouse lock. Try Agara Lake Trail and ITI Layout Lake for shoreline railings and seating, or 19th Main Road for crossings and parked cars. Street furniture and vehicles are inferred.
- **Radio** (I) opens the [player and FM guide](docs/radio_implementation.md). Use K to play or pause and [ or ] to change stations. The FM dial supports a compatible USB RTL-SDR receiver, personal stream mappings and an optional one-time location match. No hardware is needed for the bundled music.
- **Ride** (J) boards a nearby car or auto in Walk. The vehicle follows traffic. Use W/S to adjust speed and brake, B to change view and J to exit. The radio follows the departing vehicle until you take it with you or it goes out of range.
- **Street life** in Environment controls the population, from off through 180%. Choose a day profile. Set a date and time, stand still and select Replay to restart that local population. Calendar follows the date in Bengaluru. Holiday is a manual override. The counts include nearby streets outside the camera view.
- **Outer Ring Road · buses** and **19th Main Road** show weekday commuter traffic at 08:35. Try **Auto-rickshaw route** for a quieter lane, **Service Road · crossing** for a junction, **Swabhiman Park** for walkers, and **19th Main · cafés** at dusk. Use **27th Main · shopfronts** to compare open and shuttered shops. **Yellow Line · viaduct** frames the train in either view during operating hours. See the [simulation guide and captures](docs/living_city.md).
- **Agara Lake · swim** in the map starts you in waist-deep flotation with the walking camera behind you. Hold W to approach shore, wade and step out. Wind adds drift and the swimmer leaves ripples. Lake depths are estimated.
- **Settings** (P) saves walking speed, flight speed, sprint multiplier, look sensitivity, vertical inversion, walking field of view, crosshair, minimap and FPS preferences locally. Press ? for the control list, V to switch modes, M for the map, T for weather, R to centre or H to hide and restore the interface.
- **Environment** starts at the browser's current instant displayed in Bengaluru time. Date and time edits freeze the clock. Season presets change wind and weather independently of the astronomical date. Try June 21 at 12:22 IST, then December 21. The sun changes sides at noon. The quality control reports FPS, frame time, visible tiles and triangles, estimated texture bytes, cache memory and resolution scale.
- **Sources** lists credits and offers the derived district database. See [provenance](docs/data.md), [mesh generation](docs/mesh.md) and [runtime and verification](docs/runtime.md).

## Check

```sh
pnpm lint && pnpm format:check && pnpm typecheck && pnpm test
pnpm audit --prod
pnpm build && pnpm start
# In another terminal, with agent-browser installed
pnpm test:e2e
ATLAS_URL=http://localhost:3000 sh e2e/radio.sh /tmp/atlas-radio-run
ATLAS_URL=http://localhost:3000 sh e2e/visual.sh /tmp/atlas-capture
ATLAS_URL=http://localhost:3000 sh e2e/living.sh /tmp/atlas-life
ATLAS_SOAK=1 pnpm exec vitest run src/features/atlas/engine/living/flow.test.ts --reporter verbose
```

Set `ATLAS_URL` for a different running instance. Pipeline checks are in [the rebuild guide](docs/data.md). See the [repository map](.github/REPO_MAP.md) and [engineering guide](.github/copilot-instructions.md).

[Before and after](docs/visuals/index.html) · [Measurements](docs/implementation_progress.md) · [Roadmap](docs/implementation_roadmap.md)
