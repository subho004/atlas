# Lower-end devices

No physical low-end, Intel or low-memory device was available, and only Chromium was tested. Nothing here proves real hardware compatibility.

| Check                        | Method               | Result                                                       |
| ---------------------------- | -------------------- | ------------------------------------------------------------ |
| Slow CPU                     | DevTools 4× throttle | Walking 21 to 59 FPS, see [results](before_after_results.md) |
| Slow network                 | 20 Mbps, 60 ms       | Cold load 9.2 s to 6.8 s                                     |
| No WebGL 2                   | Chromium flags       | Message and Retry button shown                               |
| Software renderer, 390 × 844 | SwiftShader          | World loads; about 2 FPS. Usable for inspection only         |

Untested: Safari, Firefox, physical phones, thermal throttling, memory pressure.
