# Fixed-camera repeats

Production Chromium via agent-browser, 1280 × 800. Use fresh output folders. The linked JPEGs are previews. Measurements use the original PNGs.

## I16 · HSR

Run `sh e2e/night-road.sh /tmp/atlas-night-new` with ffmpeg installed. Clear, paused, 18 December 2026, 245 m home view. The probes sample the main corridor above the junction and the lane below the pale roofs. Values are mean Rec.709 luma on 8-bit RGB. Return error averages absolute pixel differences over the central 1120 × 550 area against the first capture at that hour.

| Hour IST                                 |  Main |  Lane | Return error |
| ---------------------------------------- | ----: | ----: | -----------: |
| [18](evidence/night-18.jpg)              | 62.94 | 55.11 |              |
| 19                                       | 38.78 | 38.14 |              |
| 21                                       | 39.85 | 39.01 |              |
| [23](evidence/night-23.jpg)              | 39.78 | 39.00 |              |
| 18 again                                 | 62.97 | 55.06 |        0.041 |
| [23 again](evidence/night-23-return.jpg) | 39.77 | 38.99 |        0.008 |

The dusk difference narrows to less than one unit after 19. The warm pools are visually similar. Repeat frames are close, but a pair of stills cannot rule out transient flicker. These strips include adjacent surfaces and do not establish road class. Match actual road tags before changing lamp gains.

## I28 · North construction demonstration

Run `sh e2e/construction.sh /tmp/atlas-site-new`. On 18 December 2026, the [foundation](evidence/site-north.jpg) changed to [rain hold](evidence/site-rain.jpg) with the same structure. Clear weather and the [finish preset](evidence/site-finish.jpg) added the frame and safety nets. On 18 October 2027 [handover](evidence/site-handover.jpg) removed the crane. Restoring the original date [restored the foundation](evidence/site-return.jpg). The Simulation label remained visible throughout. The East mission completed and the run reported no browser or resource errors.

Return was tested before resizing. The checked-in replay moves that step after restoring desktop size to preserve the previous mobile handover capture. This covers a single session. No prior-visit comparison UI or saved observation was verified.
