# Atlas radio architecture

[Research](radio_research.md) · [Rights matrix](radio_licensing_matrix.md) · [Usage and verification](radio_implementation.md)

## Ownership and trust boundaries

The client [Radio component](../src/features/atlas/components/radio/radio.tsx) stays mounted inside the explorer across map panels, HUD changes, flight, walking and driving. One [receiver](../src/features/atlas/radio/receiver.ts) exposes snapshots via React’s external store API. The scene publishes location, heading, weather and an optional vehicle identity. It has no dependency on station providers or audio APIs. Navigation and playback work without a remote Atlas service.

| Input                 | Admission and metadata                                                                                                                                                            | Delivery                                                                                                |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Licensed live station | A reviewed direct agreement, positive commercial and application permissions, official source, licence evidence, attribution, a technical pass and expiry check. Currently empty. | Direct HTTPS media with browser CORS and native decoding. No proxy, playlist scraper or retransmission. |
| Licensed track        | Individually checked work, artist, original URL, distribution permission, licence link, credit and changes. The current schema recognizes CC BY 4.0 and CC0 1.0.                  | Approved same-origin asset with a tested file digest.                                                   |
| Atlas original        | Project score, procedural ambience or a new project recording with provenance.                                                                                                    | Local media or a Web Audio graph.                                                                       |
| Personal              | A file, public HTTPS stream URL or a frequency mapping. File names and URL hosts are unverified.                                                                                  | Temporary blob URL or a direct browser connection. No uploads.                                          |
| Broadcast FM          | A physical receiver explicitly selected by the listener. Frequency labels are directory hints.                                                                                    | USB samples decoded locally. No internet radio fallback or inferred station identity.                   |

[Catalogue validation](../src/features/atlas/radio/catalogue.ts) uses a reviewed JSON file with Zod checks. It never imports search results, FM listings, files or personal links. The picker filters expired entries at connection and reschedules at the next expiry, including while a track plays. It rechecks on visibility changes and before playback. Expiry uses browser wall time, independent of the editable simulation date. Anyone distributing the app must separately remove withdrawn assets from deployments and caches. This local validation cannot enforce contractual access restrictions or revoke downloads.

## Station and track selection

[Playlist rules](../src/features/atlas/radio/playlist.ts) operate on the eligible catalogue in file order. The first eligible entry per station represents that channel in the directory and favourites. Keep its ID stable. Track controls stay inside the station. Shuffle prefers tracks outside recent history, excludes the playing track where possible and uses history for previous. Only successful catalogue playback updates history. The FM clock, personal files and external links have separate lifecycles.

A time update within 1.5 seconds of the end starts the next track. A one-shot guard also accepts the ended event if the browser throttles updates. Switching detaches outgoing callbacks so late events cannot advance twice. A slow network can still cause a gap. A failed local file surfaces an error and allows retry or skip without an endless retry loop.

The receiver applies one priority multiplier to radio gain. Camera shot replays silence the mix unless enabled. Browser speech synthesis uses 18% of the selected level and ride or visible mission notices use 45%. The highest priority wins. A silenced track keeps its position in the programme. City ambience has its own controls. There is no separate dialogue engine or saved-game audio timeline.

## Audio lifecycle

1. The first explicit play, ambient toggle or USB connection creates the audio context. Loading the world requests no recordings. Volume, mute, ambient level, last approved track, station favourites, shuffle, camera replay preference and up to 12 recently played IDs persist under `atlas.radio.v1`.
2. [Media decks](../src/features/atlas/radio/media.ts) use a detached audio element, anonymous CORS and one source node per element. For a playlist transition the outgoing deck keeps playing until the incoming decoder starts. Gain targets ease over a 150 ms time constant and the retiring deck is released after 1.05 s. Other sources use a short fade. At most one outgoing deck survives. Pause tears down the decoder and retains the file offset. Live playback reconnects at the current point.
3. The [engine](../src/features/atlas/radio/playback.ts) handles waiting, autoplay rejection, interruption, format errors, a 12 s watchdog and two retries for eligible live-source failures after 1.2 s and 3 s. A blocked context requires another user gesture. Hidden tabs and page exits pause playback and stop ambience. A same-origin BroadcastChannel asks other open Atlas tabs to pause where supported. This is best-effort focus coordination.
4. Turning off the radio keeps the independent city layer available. Stopping or replacing a file revokes its URL. Unmount releases listeners, timers, USB, bounded queues, blobs, audio nodes and the context. No recording, analytics or application cache of third-party media. Only the original four MP3 routes request private browser caching for one hour.

A direct URL must be HTTPS without embedded credentials or literal IPs. The validator rejects common local host suffixes and known playlist extensions. It cannot prove that DNS or redirects lead to a public host. Only enter trusted endpoints. A browser request can expose the listener’s IP and origin to the provider. No Atlas server fetches a supplied URL. Content Security Policy allows HTTPS in `media-src` while retaining the existing fetch restrictions.

## World and vehicle integration

[Ride controls](../src/features/atlas/engine/navigation/ride.ts) select a nearby eligible passenger car or auto in the active road simulation. A stable actor identifier follows interpolated movement. Traffic retains steering and collision checks. Braking does not trigger stalled-car rerouting. A roof/chase camera retracts near obstacles. Exiting searches for a clear verge and falls back to the boarding pose if the search fails. Replay or teleport can replace the actor. A viewport resize refreshes surrounding traffic without clearing the entire population.

The [spatial mixer](../src/features/atlas/radio/spatial.ts) works in local metres. Personal and in-car sources are centred, with separate cabin filtering. Outside, relative heading determines stereo pan. Gain falls as `1 / (1 + (distance / 5)²)`, with an additional fade between 30 and 42 m. Distance lowers the cutoff frequency. At 42 m or on source loss the receiver pauses. **Take radio with me** releases the car and returns to full personal level. No acoustic ray tracing or building occlusion is simulated.

[City ambience](../src/features/atlas/radio/city-bed.ts) generates traffic and air noise on demand. The 11 s stereo and 7 s mono loops occupy about 1.43 MiB of sample data. Cabin gain is 33% of the outdoor level. Rain and wind change filtering and gain. These are synthesized layers, independent of individual traffic actors.

## Lightweight FM

The [dial](../src/features/atlas/radio/fm-dial.ts) stores integer kHz. The slider moves by 100 kHz from 87.5 to 108 MHz. Arrows cycle through the local frequency list, or move by one step in Manual. The 50 km nearest-city cutoff selects a guide only. **Use map** samples the explorer’s position. **Near me** uses a single permissioned location fix. Changing city preserves the selected frequency. The guide is offline. No coordinates go to a radio directory. Up to 24 HTTPS mappings per guide live only in the current tab.

[USB reception](../src/features/atlas/radio/fm-hardware.ts) filters the WebUSB chooser to Realtek 0bda:2832 and 0bda:2838. Once selected, the app imports Web RTL-SDR 3.0.7 and Signals 0.10.3. At the requested 1.008 million complex samples per second, three outstanding reads each span about 21.3 ms. Wideband FM decoding produces stereo PCM at 48 kHz, scheduled with 80 ms initial lead and approximately 200 ms lookahead. A revision number invalidates old data on retune. Pause, switching sources and errors close the receiver. A watchdog handles a stalled device. Browser USB support and drivers vary. Playing indicates decoded audio blocks, which can include static. There is no RDS identification, signal survey or remote access to a receiver in Bengaluru.

### Browser tuning

[Programme selection](../src/features/atlas/radio/fm-programme.ts) uses the existing reviewed catalogue. Explicit hardware reception and user-provided mappings override automatic selection. Verified, tested stations match by city, kHz and broadcaster label. The receiver checks expiry on selection and refreshes when a grant expires. External audio still needs a direct browser-compatible HTTPS endpoint with CORS. The app makes no directory request, stores no live audio and never treats a successful playback check as rights evidence.

Without an eligible stream the dial displays Atlas music. The three original scores run on a 288-second schedule computed from the wall clock. Adjacent Bengaluru presets use different scores, with staggered start points across the dial. Returning to a preset rejoins the programme in progress. An ended callback advances playback using the existing audio context. The deck aborts that callback on retune or stop. There is no background timer for scheduling and no additional audio bundle. The regular Stations tab retains its single-track loops.
