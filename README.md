<h1 align="center">Atlas</h1>

<p align="center">
  <strong>Explore Bengaluru and its outskirts in 3D from your browser.</strong><br>
  Fly over Whitefield, walk through Cubbon Park or hail an auto in Koramangala.
</p>

<p align="center">
  <a href="LICENSE"><img alt="Atlas Noncommercial License 1.0" src="https://img.shields.io/badge/license-Noncommercial-8b5cf6?style=flat-square"></a>
  <a href="https://github.com/subho004/atlas/stargazers"><img alt="GitHub stars" src="https://img.shields.io/github/stars/subho004/atlas?style=flat-square&amp;color=e3b341"></a>
  <a href="https://github.com/subho004/atlas/issues"><img alt="Open issues" src="https://img.shields.io/github/issues/subho004/atlas?style=flat-square&amp;color=00897b"></a>
  <a href="https://github.com/subho004/atlas/commits/main"><img alt="Last commit" src="https://img.shields.io/github/last-commit/subho004/atlas?style=flat-square&amp;color=3674b5"></a>
</p>

<p align="center">
  <a href="package.json"><img alt="Node.js 24" src="https://img.shields.io/badge/Node.js-24-43853d?style=flat-square&amp;logo=nodedotjs&amp;logoColor=white"></a>
  <a href="package.json"><img alt="Next.js 16" src="https://img.shields.io/badge/Next.js-16-111111?style=flat-square&amp;logo=nextdotjs"></a>
  <a href="tsconfig.json"><img alt="TypeScript strict" src="https://img.shields.io/badge/TypeScript-strict-3178c6?style=flat-square&amp;logo=typescript&amp;logoColor=white"></a>
  <a href="docs/runtime.md"><img alt="CesiumJS and WebGL 2" src="https://img.shields.io/badge/CesiumJS-WebGL_2-156c80?style=flat-square&amp;logo=cesium&amp;logoColor=white"></a>
</p>

<p align="center">
  <a href="#demo-videos">Demo videos</a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="#first-trip">First trip</a> ·
  <a href="#controls">Controls</a> ·
  <a href="docs/expanded_mission_catalogue.md">Missions</a> ·
  <a href="#contributing">Contributing</a>
</p>

[![The seven Bengaluru regions in Places above MG Road](docs/visuals/bengaluru-places.png)](docs/README.md)

## What you can explore

- **[4,831.84 km² of regional coverage](docs/bengaluru_coverage_matrix.md).** Explore Central, North, South, East, Southeast and West Bengaluru, plus Bengaluru Outskirts. Atlas streams streets and buildings as you move. HSR Layout is the starting area. Roads, footprints and lakes come from geographic data. Most building heights, street details and lake depths are estimates.
- **Bengaluru place search.** Look up a shop, address or street. Fly to results across the coverage area. Places beyond the 3D boundary include coordinates and a map link.
- **Street life across Bengaluru.** Compare rush hour with a quiet night, watch the Yellow Line or replay the same street with a different population density.
- **162 built-in missions.** Try the [regional journeys](docs/expanded_mission_catalogue.md#regional-journeys) between neighbourhoods or open the [field guide](docs/expanded_mission_catalogue.md) for objectives, hints and badges. Progress lasts for the current tab session.
- **[My missions](docs/my_missions.md).** Create timed or untimed Bengaluru routes, save them locally and share JSON challenges. Try [Garden to office](docs/garden-to-office.json).

## Demo videos

Select a thumbnail to open the MP4 from GitHub. Your browser may download it. All eight recordings are silent.

|                     [![Across HSR Layout](assets/thumbnails/01.jpg)](assets/videos/overview/01-district-tour.mp4?raw=true)<br>[▶ Across HSR Layout](assets/videos/overview/01-district-tour.mp4?raw=true) · 1:55                     | [![First- and third-person flight and walking](assets/thumbnails/02.jpg)](assets/videos/world-exploration/02-four-views.mp4?raw=true)<br>[▶ First- and third-person flight and walking](assets/videos/world-exploration/02-four-views.mp4?raw=true) · 1:19 |
| :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------: | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------: |
| [![Traffic, pedestrians and wildlife](assets/thumbnails/03.jpg)](assets/videos/living-city/03-street-rhythms.mp4?raw=true)<br>[▶ Traffic, pedestrians and wildlife](assets/videos/living-city/03-street-rhythms.mp4?raw=true) · 1:47 |                [![Auto ride and Yellow Line metro](assets/thumbnails/04.jpg)](assets/videos/transportation/04-auto-ride.mp4?raw=true)<br>[▶ Auto ride and Yellow Line metro](assets/videos/transportation/04-auto-ride.mp4?raw=true) · 1:10                |
|           [![Earning three mission badges](assets/thumbnails/05.jpg)](assets/videos/missions/05-first-badges.mp4?raw=true)<br>[▶ Earning three mission badges](assets/videos/missions/05-first-badges.mp4?raw=true) · 1:00           |                     [![Daylight, night and rain](assets/thumbnails/06.jpg)](assets/videos/environment/06-light-and-rain.mp4?raw=true)<br>[▶ Daylight, night and rain](assets/videos/environment/06-light-and-rain.mp4?raw=true) · 1:18                     |
|            [![Finding Urban Vault 468](assets/thumbnails/07.jpg)](assets/videos/place-search/07-place-finder.mp4?raw=true)<br>[▶ Finding Urban Vault 468](assets/videos/place-search/07-place-finder.mp4?raw=true) · 0:50            |       [![Radio and swimming at Agara Lake](assets/thumbnails/08.jpg)](assets/videos/advanced-features/08-lakeside-radio.mp4?raw=true)<br>[▶ Radio and swimming at Agara Lake](assets/videos/advanced-features/08-lakeside-radio.mp4?raw=true) · 0:54       |

[Full gallery and screenshots](assets/README.md) · [Recording notes](assets/recording-notes/recording-index.md)

## Quick start

Use **Node.js 24**, **pnpm 11.20.0** and a browser with **WebGL 2**. The district, regional tiles and Bengaluru place data are included. You can explore without API keys, Python or a separate database service.

```sh
git clone https://github.com/subho004/atlas.git
cd atlas
pnpm install --frozen-lockfile
pnpm dev
```

Open **[localhost:3000](http://localhost:3000)**. If that port is busy, run `pnpm dev --port 3130` and open [localhost:3130](http://localhost:3130). Press `Ctrl+C` to stop.

<details>
<summary>Production build and local storage</summary>

```sh
pnpm build
pnpm start --port 3130
```

Development and production builds copy Cesium into `public/cesium/`. Development, builds and tests also prepare a SQLite index from the [Bengaluru place release](data/README.md). Allow about 260 MiB under `.atlas/` for the index. Next.js fetches Geist during the build.

</details>

### Deploy to Cloudflare

Follow the [Workers Free dashboard guide](docs/cloudflare.md) to publish the interactive city with browser-based place search. Run `pnpm build:cloudflare` for a static export in `out/`. Keep the local Next.js server for the standalone place search API.

## First trip

1. Press **M** to open **Places**. Select **View** beside a region for an overview, or expand **Central Bengaluru** and choose **MG Road**. Press **V** to walk. For another trip, try **East Bengaluru → Whitefield** or **Bengaluru Outskirts → Devanahalli**.
2. Near a passenger auto, press **J** to board. Choose a destination from the map or search. The driver follows connected roads through traffic. You may need to walk from the nearest reachable stop.
3. Press **I** and tune the FM dial. Frequencies without an approved live feed play labelled Atlas originals. No USB receiver is needed for the music.
4. Press **J** to step out, then **N** and choose **Nearby** to find a mission within 750 m.

## Controls

**Where am I?** Check the location beside the minimap, or under the map button on mobile. Click the location or press **M** for **You are here**. It shows your in-game coordinates, facing direction and position relative to a mapped landmark. For example, “340 m S of Whitefield Railway Station” means the station is north of you. [How location works](docs/README.md#where-am-i).

| Action                                     | Keys                     |
| ------------------------------------------ | ------------------------ |
| Move, look, sprint                         | `W A S D`, drag, `Shift` |
| Switch walk / fly, change camera           | `V`, `B`                 |
| Descend / climb, select flight level       | `Q` / `E`, `1`–`4`       |
| Jump, crouch, toggle mouse lock            | `Space`, `C`, `F`        |
| Board / exit, accelerate / brake           | `J`, `W` / `S`           |
| Map, missions, environment, settings       | `M`, `N`, `T`, `P`       |
| Radio, play / pause, previous / next       | `I`, `K`, `[` / `]`      |
| Centre view, hide interface, show controls | `R`, `H`, `?`            |

<details>
<summary>Map, flight, walking and swimming</summary>

- **Places** (M) opens [place discovery](docs/place_search_implementation.md). Search Bengaluru businesses, addresses or streets, filter by map area or choose **Find on map** to browse within 500 m. Use the arrow keys and Enter to visit. Results outside regional coverage include coordinates and a map link. **Surprise me** chooses a local tour.
- **Fly** uses WASD, Shift for speed, Q/E for down/up, drag to look, right-drag to pan and wheel or pinch for altitude. Tap a roof to inspect its height source. Use the compass to face north.
- **Flight camera** (B) switches between first person and the Kestrel pilot. Right-drag in third person to orbit. Move forward or drag normally to return behind the pilot. Select the height readout or press 1–4 to fly to 15, 60, 245 or 700 m above terrain. Release climb or descent to hover. G toggles a gravity drop. Apply thrust to recover. Roof and terrain clearance take priority over the selected level.
- **Walk** lands on a nearby clear road or path. Drag to look, or double-click to lock the mouse and press Escape to release. Use the joystick on touchscreens. Press B or tap the camera to follow the hiker. Right-drag to orbit. Buildings, railings, lamp posts and tree trunks block movement. Use Shift to sprint, Space to jump, C to crouch and F to toggle mouse lock. Try Agara Lake Trail and ITI Layout Lake for shoreline railings and seating, or 19th Main Road for crossings and parked cars. Street furniture and vehicles are inferred.
- **Agara Lake · swim** in the map starts you in waist-deep flotation with the walking camera behind you. Hold W to approach shore, wade and step out. Wind adds drift and the swimmer leaves ripples. Lake depths are estimated.

</details>

<details>
<summary>Rides, radio and street life</summary>

- **Ride** (J) boards a nearby vehicle in Walk. Use **Hail auto** when no auto is nearby. A clear connected pickup is required within 32 m. Choose **Destination** (M), search across Bengaluru or tap the map. **Fit route** shows the trip. The final walking gap is an estimate. Cars use district destinations. The vehicle follows traffic. Use W/S to adjust speed and brake, B to change view and J to exit. For local traffic, the radio follows the departing vehicle until you take it with you or it goes out of range.
- **Radio** plays 39 recordings across 15 stations. Open **Tracks** to pick a song, shuffle or replay a recent favourite. [Watch the demo with sound](docs/visuals/radio/README.md). The FM dial supports personal stream mappings, an optional one-time location match and over-the-air reception with a compatible USB RTL-SDR receiver. See the [player and FM guide](docs/radio_implementation.md).
- **Street life** in Environment controls the population, from off through 180%. Choose a day profile. Set a date and time, stand still and select Replay to restart that local population. Calendar follows the date in Bengaluru. Holiday is a manual override. The counts include nearby streets outside the camera view.
- **Outer Ring Road · buses** and **19th Main Road** show weekday commuter traffic at 08:35. Try **Auto-rickshaw route** for a quieter lane, **Service Road · crossing** for a junction, **Swabhiman Park** for walkers, and **19th Main · cafés** at dusk. Use **27th Main · shopfronts** to compare open and shuttered shops. **Yellow Line · viaduct** frames the train in either view during operating hours. See the [simulation guide and captures](docs/living_city.md).

</details>

<details>
<summary>Settings, sunlight and performance</summary>

- **Settings** (P) saves walking speed, flight speed, sprint multiplier, look sensitivity, vertical inversion, walking field of view, crosshair, minimap and FPS preferences locally. Press ? for the control list, V to switch modes, M for the map, T for weather, R to centre or H to hide and restore the interface.
- **Environment** uses the browser's local date and wall time as the [simulated Bengaluru clock](docs/day_cycle.md). Date and time edits freeze the clock. Season presets change wind and weather independently of the astronomical date. Try June 21 at 12:22 IST, then December 21. The sun changes sides at noon. The quality control reports FPS, frame time, visible tiles and triangles, estimated texture bytes, cache memory and resolution scale.

</details>

## Contributing

[Report a bug](https://github.com/subho004/atlas/issues/new) with the location, camera mode, simulated time, browser and steps to reproduce it. For rendering issues, include a screenshot and your graphics settings.

For a code change, fork the repository, create a branch and open a focused pull request. Start with the [repository map](.github/REPO_MAP.md) and [engineering guide](.github/copilot-instructions.md). Include the checks you ran and matching before-and-after views for visual changes.

### Local checks

```sh
pnpm lint && pnpm format:check && pnpm typecheck && pnpm test
pnpm audit --prod
pnpm build && pnpm start
```

<details>
<summary>Browser checks and simulation soak test</summary>

With Atlas running on port 3000 and `agent-browser` installed, open a second terminal. Set `ATLAS_URL` to target another instance.

```sh
pnpm test:e2e
ATLAS_URL=http://localhost:3000 sh e2e/radio.sh /tmp/atlas-radio-run
ATLAS_URL=http://localhost:3000 sh e2e/visual.sh /tmp/atlas-capture
ATLAS_URL=http://localhost:3000 sh e2e/living.sh /tmp/atlas-life
ATLAS_SOAK=1 pnpm exec vitest run src/features/atlas/engine/living/flow.test.ts --reporter verbose
```

</details>

## Documentation

Start with the [Bengaluru guide](docs/README.md) for the seven regions, map coverage, examples and known limits.

| Topic            | Guides                                                                                                                                                                                                                       |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| City coverage    | [Coverage and data quality](docs/bengaluru_coverage_matrix.md) · [Streaming](docs/city_streaming_architecture.md) · [Street activity](docs/regional_simulation_profiles.md) · [Auto routes](docs/road_connectivity_audit.md) |
| World generation | [Data and rebuild checks](docs/data.md) · [Mesh generation](docs/mesh.md) · [Runtime](docs/runtime.md)                                                                                                                       |
| Exploration      | [Place search](docs/place_search_implementation.md) · [Living city](docs/living_city.md) · [Mission field guide](docs/expanded_mission_catalogue.md)                                                                         |
| Project progress | [Roadmap](docs/implementation_roadmap.md) · [Bengaluru release log](docs/bengaluru_implementation_progress.md) · [City gallery](assets/visual_library/index.html)                                                            |

## Data and credits

Open **Sources** for Bengaluru map credits and the downloadable HSR core database. The surrounding city uses [streamed regional tiles](docs/city_streaming_architecture.md). See [map provenance](docs/data.md) and the [radio licensing matrix](docs/radio_licensing_matrix.md) for source-specific permissions and restrictions.

## License

Atlas is source-available under the [Atlas Noncommercial License 1.0](LICENSE). You can use, modify, host and share Atlas for noncommercial purposes. When distributing copies, keep the license and copyright notices and identify your changes.

**Commercial use requires prior written permission** from the relevant copyright holders. This includes paid client work, ad-supported deployments and commercial products. Map data, dependencies and other separately licensed materials retain their own terms.
