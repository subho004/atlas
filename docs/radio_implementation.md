# Listening in Atlas

[Architecture](radio_architecture.md) · [Source research](radio_research.md) · [Licensing matrix](radio_licensing_matrix.md) · [Recording credits](../public/radio/provenance.txt)

Select **Radio** below the Atlas name or press **I**. Playback starts only when you ask. **K** plays or pauses. Use **[** and **]** for previous and next, even when the player is minimized. **Esc** closes the expanded player. The power button stops the selected source. **City** has its own switch and volume.

## Ways to listen

- **Stations** offers 39 tracks across 15 playlists, totalling 2 h 6 min 53 s before crossfades. Search by track, station, genre or artist. The heart saves the station. The current song links to its source and licence.
- Open **Tracks** to choose a song, or use the skip icons to move through the playlist. **Shuffle** favours unheard songs. **Recent** replays any of the last 12 distinct catalogue selections. Bracket keys change stations.
- Enable **Music during camera replays** to keep listening through a shot. The default silences the radio during replay and restores the chosen volume afterward. Pause and resume retain the offset within this session. Reloading restores the last approved selection silently. Press Play to start from the beginning.
- **FM** opens on Bengaluru 91.9 MHz. Use the slider, arrows or a listed frequency. **Near me** matches a single browser position to the nearest listed city within 50 km. Choose **Use map** for HSR Layout, select another city manually or choose Manual anywhere. Choose a preset, use the arrows or release the slider to start audio. The Play button starts the displayed frequency. When the dial says **Atlas music**, the sound is an original Atlas recording. There are currently no approved live station feeds.
- For over-the-air audio use a compatible RTL2832U USB receiver, antenna and a WebUSB browser on HTTPS or localhost. Open **Optional USB receiver**, choose **Connect USB**, select your receiver and tune. The radio hears broadcasts where the antenna is located. Closing the chooser, disconnecting or switching sources releases the session. Some systems require driver configuration. If the browser lacks WebUSB the frequency guide still works.
- Without hardware, **Listen on Indigo** opens the [station’s own player](https://www.indigomusic.com/listen) for 91.9 in Bengaluru. **Listen on Akashvani** opens the [official live player](https://akashvani.gov.in/radio/live.php). Other links may be informational. No third-party station is rebroadcast or automatically played by Atlas.
- **Map my stream** attaches an authorized, direct HTTPS audio URL to the selected city and frequency for this tab. **Map & play** starts it. Use the numbered buttons to switch your mappings and **Remove** to forget one. **Personal** also supports one-off streams and local audio files. Direct sources need CORS and native codec support. Avoid playlists, credentials and private URLs. No file is uploaded.
- **Ride** appears in Walk when a suitable car or auto comes within 24 m. Use **J** to board or exit. The simulation steers. Use **W/S** or the vertical joystick for speed, **B** for chase or roof view and **A/D** or drag to look around. Try Outer Ring Road · buses on 18 December 2026 at 08:35 IST and press Replay. After leaving, listen as the car pulls away or select **Take radio with me**.

## Adding content

1. Document ownership or the actual grant, commercial use, embedding, spatial playback, distribution where needed, covered territories, expiry, attribution and any restrictions. Verify the recording and underlying works individually. Keep incomplete evidence outside the approved list.
2. Extend [catalogue.json](../src/features/atlas/radio/catalogue.json) following the matching provider. Use a unique identifier, display metadata, original URL, licence evidence URL and verification date. A live addition needs the direct station agreement, mandatory station credit, HTTPS media and successful playback test. For automatic tuning add an fm object containing city and integer khz matching the local guide and use the exact guide label in station. Keep geographically restricted material out until enforceable. Do not add external live URLs to the cache policy.
3. For a cleared download, verify permission for changes, preserve the source hash, place the final bytes under `public/radio/`, record their SHA-256 and edits and update [credits](../public/radio/provenance.txt). The bundled asset test deliberately requires review when the selection changes. When adding a live station, split its transport test from the local file integrity loop. The catalogue supports pending recording checks during development. Only ship tested entries. A successful decode never approves rights.
4. Run the checks below. Regenerate only the three project scores with `python pipeline/radio.py` from the mesh environment with FFmpeg and libmp3lame. Never replace an asset automatically when its digest changes.

## Playlist verification, 20 December 2026

[Watch the gameplay recording and see the desktop and mobile controls](visuals/radio/README.md). Run the production app and point both commands at it from the repository root. The second script expects an unused output path.

```sh
ATLAS_URL=http://localhost:3130 sh e2e/radio-playlists.sh
ATLAS_URL=http://localhost:3130 sh e2e/radio.sh /tmp/atlas-radio-$(date +%s)
```

- All 39 distributed files passed full decoding, inventory and hash checks. In production Chromium, the playlist script confirmed each asset path, displayed title, advancing playback clock and nonzero mixed audio. These are short playback samples. The analyser measures the output bus, so during overlap it cannot isolate the two recordings.
- No recording was requested on page load. A next-track command produced two playing elements at 113 ms of incoming audio, returning to one. A separate test sought to two seconds before the end and observed automatic overlap and release.
- One run across the catalogue created 44 elements. After settling and explicit collection, one remained and was playing. World-inclusive JS heap measured 116.5 MiB after first play and 101.8 MiB at the end. This short sample excludes native decoder and GPU allocations.
- History stopped at 12 entries. Shuffle survived reload with playback off. The ride suite covered cabin and roadside playback, mute, city volume, personal files, FM fallback and recovery from intentional stream failures. USB and location checks use test doubles.
- A separate browser check saved two flight views and sampled final gain every 25 ms. Replay went from 0.45 to zero and back to 0.45. Reverse replay with music enabled stayed at 0.45. Speech and gameplay notice priority have unit coverage. There is no voiced dialogue campaign or saved-game loader to test.
- The full suite passed 888 tests across 136 files. Device speakers, physical USB reception, real mobile Safari, prolonged memory stability and gapless playback on slow networks remain unverified.

## Original browser verification, 19 December 2026

Run from the repository root with a fresh output directory. Chrome’s device, location and audio permissions can vary. The tests use an isolated agent-browser session.

```sh
pnpm build && pnpm start --port 3130
# In a second terminal
ATLAS_URL=http://localhost:3130 pnpm test:e2e
ATLAS_SOAK=1 sh e2e/radio.sh /tmp/atlas-radio-run
```

| Production check      | Result                                                                                                                                                                                                                                                                                                                                                  |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Controls and credits  | All four recordings produced PCM. Verified [attribution](visuals/radio/credits.jpg), switching, independent city audio, volume, mute, pause, minimize, file selection and saved preferences after refresh. No MP3 fetch before play.                                                                                                                    |
| World interaction     | [In vehicle](visuals/radio/cabin.jpg) and [on foot](visuals/radio/outside.jpg). At 45% volume an earlier exit measured gain 0.45 → 0.175 → 0.043 before pause. The later replay also tested bringing the radio back to the walker.                                                                                                                      |
| Responsive controls   | 1280 × 800 desktop, 840 × 810 tablet, [390 × 844 phone](visuals/radio/fm.jpg), [320 × 720 ride](visuals/radio/ride-mobile.jpg) and Chromium touch emulation. Steering through traffic survived resize. The 320 px check hit-tests Exit and Brake while the tuner is open.                                                                               |
| Stream transport      | A temporary local HTTPS sender served original Atlas audio from a different test origin with CORS. Mapping 91.9 → 92.7 → 91.9 exercised loading, buffering, playing, switching and a single playing element. A reserved invalid hostname exercised the error message, removal and recovery. No real broadcaster feed was ingested.                      |
| Location and hardware | Confirmed the location-denied fallback. Simulated Chennai coordinates then returned to Bengaluru via the map. Simulated USB cancellation. The real WBFM decoder recovered a synthetic 1 kHz signal with the device and audio boundaries mocked. No physical tuner, antenna, real geolocation, Safari or iOS device was tested.                          |
| Checks                | Production build, lint, formatting, type checking, 228 Vitest tests, two benchmark harness tests, production audit, explorer and radio journeys passed. One navigation test exceeded its timeout while two browser tests competed for CPU. The standalone full run passed unchanged. No unexpected browser or WebGL errors in the recorded normal flow. |

## Measurement notes

A headless Chromium run at 1280 × 800 used the same 245 m flight view before and after playback. The [probe](../e2e/radio-probe.js) reads decoder clocks, final gains and weak references to detached media. It records no audio. The [frame sampler](../e2e/frame-sample.js) measures the whole scene in short windows.

| Measurement                                               | Result                                                                                                                                                                                                                                                                                                                                 |
| --------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Before playback / playing with ambience after 40 switches | 60 / 60 FPS, 16.7 / 16.8 ms p95 frame time, 245 / 245 median WebGL submissions. These are short samples on the test host.                                                                                                                                                                                                              |
| JS heap after explicit collection                         | 88.0 MiB after switching, 87.3 / 88.1 / 87.8 MiB at approximately 35 / 65 / 95 s, 88.1 MiB after the loop. Includes the world. No GPU or native decoder memory measurement.                                                                                                                                                            |
| Playback and release                                      | One active media element through the 96 s loop. Clock advanced from 95.50 s to 5.56 s across the boundary. Zero retained media elements after shutdown in this run. Muted radio RMS reached zero with nonzero city output.                                                                                                             |
| Transfer                                                  | Before the cache change, rapid switching repeatedly transferred the same files. With one-hour private caching and a larger Resource Timing buffer, 40 switches showed one nonzero transfer entry per file. Partial requests and cancellation make a transfer total unreliable. The four files together occupy 9,668,057 bytes on disk. |
| FM cost                                                   | Three optional driver and decoder chunks totalled roughly 13.3 KiB gzip in the inspected production build. A synthetic Node sample measured about 0.87 ms per 21.3 ms input block. That excludes USB, browser scheduling and rendering.                                                                                                |

This test bounds one replay. Physical reception, sustained device CPU, thermal behaviour, background OS interruptions and mobile memory still need field measurements. Streaming rights and browser compatibility remain separate checks.

## Browser dial verification

An agent-browser run on the production build selected all 11 Bengaluru presets. The Web Audio analyser measured nonzero output with one active player after settling at each frequency. The minimized Next control wrapped 104.0 to 90.4. A pointer drag to 106.0 created one additional deck on release. A development run also observed the scheduled change to the next score. These are original music checks. Licensed station selection uses simulated records in unit tests. No third-party live broadcast was played or recorded.
