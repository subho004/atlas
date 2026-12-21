# Recording index

Recorded on **21 December 2026** from the local production build at `6db8d87`. Times below are simulation settings in IST. All eight clips use the updated regional meshes. The other 28 films in the visual library are earlier captures.

| Film                                                                       | Duration | Resolution | Review                       |
| -------------------------------------------------------------------------- | -------- | ---------- | ---------------------------- |
| [01-district-tour.mp4](../videos/overview/01-district-tour.mp4)            | 0:33     | 1440 × 810 | Decoded and visually sampled |
| [02-four-views.mp4](../videos/world-exploration/02-four-views.mp4)         | 0:30     | 1440 × 810 | Decoded and visually sampled |
| [03-street-rhythms.mp4](../videos/living-city/03-street-rhythms.mp4)       | 0:40     | 1440 × 810 | Decoded and visually sampled |
| [04-auto-ride.mp4](../videos/transportation/04-auto-ride.mp4)              | 1:27     | 1440 × 810 | Decoded and visually sampled |
| [05-first-badges.mp4](../videos/missions/05-first-badges.mp4)              | 0:34     | 1440 × 810 | Decoded and visually sampled |
| [06-light-and-rain.mp4](../videos/environment/06-light-and-rain.mp4)       | 0:29     | 1440 × 810 | Decoded and visually sampled |
| [07-place-finder.mp4](../videos/place-search/07-place-finder.mp4)          | 0:29     | 1440 × 810 | Decoded and visually sampled |
| [08-lakeside-radio.mp4](../videos/advanced-features/08-lakeside-radio.mp4) | 0:30     | 1440 × 810 | Decoded and visually sampled |

## 01 · From HSR across Bengaluru

**10:15 IST** · Fly. Fly over HSR, then visit the rooftops around SperogenX Biosciences and Vaastu Greens. Both place cards show how Atlas estimates height.

## 02 · Four ways to see the street

**14:10 IST** · Fly and Walk. Switch between first and third person above the district, crouch on 19th Main Road and follow the path at Swabhiman Park.

## 03 · From rush hour to the park

**08:35, 16:05 and 08:15 IST** · Walk. Watch traffic on Outer Ring Road, cross to the shops on 27th Main and follow pedestrians through Swabhiman Park.

## 04 · An auto ride and the Yellow Line

**11:35 and 08:37 IST** · Ride and Fly. Hail an auto on Service Road, search for Stanza Living Bilbao House and ride to the stop. A separate shot shows the simulated Yellow Line.

## 05 · Three first badges

**12:30 IST** · Fly and Walk. Switch cameras, find Urban Vault 468 and complete First footsteps. The three badges belong to this session.

## 06 · One crossing, four skies

**12:22, 17:35, 19:30 and 15:20 IST** · Walk. Compare midday, dusk and night on 19th Main Road. Switch to rain and finish on Agara Lake Trail.

## 07 · Finding Urban Vault 468

**10:20 IST** · Fly. Check the 10.4 m gap between the approximate Urban Vault 468 pin and the nearest mapped building. Compare a 15.1 m mapped height at Astro Maison Douce with an 18 m satellite estimate at Sri Balaji Sunflower Apartments.

## 08 · Radio on the lakeshore

**15:20 IST** · Walk and swim. Change tracks, browse the station playlist and swim at Agara Lake. The player controls are visible in this silent recording.

## Repeating the captures

1. Follow the [local setup](../../README.md#quick-start), build and serve with `pnpm start -p 3130`. The production build used here was `wjeqx1ydA_3fJspc9kHYC`.
2. Use a WebGL 2 browser with a 1440 × 810 viewport. Set the clock in Environment, then follow the actions in the shot list. Use a fresh tab session for badges. Allow time for ground tiles to load. Traffic and passers-by vary.
3. Record the loaded page. This example covers the first camera switch in film 02.

```sh
export AGENT_BROWSER_SESSION=atlas-demo
agent-browser open http://localhost:3130/
agent-browser set viewport 1440 810
agent-browser reload
agent-browser wait --fn '!!document.querySelector("[data-altitude]") && !document.querySelector("[role=status]")'
agent-browser find role button click --exact --name Environment
agent-browser fill 'input[type=time]' 14:10
agent-browser find role button click --exact --name Close
agent-browser record start /tmp/atlas-demo.mp4 --cursor --fps 30
agent-browser keydown w
agent-browser wait 3000
agent-browser keyup w
agent-browser press b
agent-browser wait 3000
agent-browser record stop
agent-browser errors
agent-browser close
```

## Edits and checks

Films 01 and 07 cut away loading gaps during long-distance jumps. Film 02 omits a blocked crossing. Film 04 joins two independent trips. The train is a simulation and the camera never boards it. Building estimates describe footprints under pins. They do not verify the occupant, façade or entrance. [Urban Vault 468 listing sources](../../data/README.md#supplemental-pins) place the approximate pin in Sector 2.

The clips are silent H.264 MP4s with a 30 fps output frame rate. Browser frame delivery varies. Each export was sampled visually, checked with ffprobe and decoded end to end with FFmpeg. Thumbnails come from the edited clips. See the [catalogue](../visual_library/manifests/catalogue.json) for file sizes and SHA-256 checksums.
