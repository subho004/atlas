# Memory and lifecycle

Fixed:

- Teardown destroyed the Cesium widget before street and roof layers removed their primitives. Layers are now released first.
- Returning to a hidden tab counted the gap as a zero-FPS second and lowered quality. That sample is now discarded.
- A tab loading in the background could trip the 45 s failure watchdog. The deadline now runs only while visible.
- Walk cells wanted by several consumers at once are fetched once. Nothing is retained after the load settles; the last caller to leave cancels it.

Bounded already: model pools, tile cache, search cache (12 MB), roof and street batches.

Watch: `auto-roads.bin` (about 10 MB compressed) stays parsed for the life of the page after the first auto trip. Not measured.

## Long session

A 30-minute run on the new build (44 laps of flying to four distant places and walking in two, sampled at one spot) held GPU buffers at about 131 MB and textures at 368 MB from the first minutes, with walking at 60 FPS and no long tasks. Uncollected JavaScript heap swung between about 160 and 680 MB ([data](after/soak-30min.json)).

To separate garbage from retention, a second 10-minute run forced collection before every sample, on both builds side by side: the old build held 182–211 MB, the new one 161–182 MB. The new build rose about 15 MB in the first laps and then stayed level. No 60-minute run was made.
