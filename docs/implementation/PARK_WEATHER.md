# Cubbon paths and HSR orientation

Run `e2e/park-weather.sh /tmp/atlas-park-new` against production on port 3130 with a fresh output folder. The Chromium replay uses 1280 × 800, the default graphics profile and 18 December 2026 at 14:15 IST paused. Browser errors and HTTP failures in the final document were empty. Position checks use the displayed coordinates, so changing walking sensitivity or speed invalidates this route.

## Cubbon Park · I09

From [270 m](evidence/pw28-park.jpg), land on [the mapped path](evidence/pw28-entry.jpg) at 12.97701, 77.59534. Follow the [southwest leg](evidence/pw28-first.jpg) through the pedestrians to [the turn](evidence/pw28-junction.jpg) at 12.97687, 77.59527, then continue [west](evidence/pw28-second.jpg) to 12.97689, 77.59515. The two 1.6 m paths join at (-4854.74, 6845.35) in obstacle cell `-3_3`. The replay covered roughly 17 m then 13 m in one walk. The second segment continues beyond the test.

The crowd briefly triggered Path blocked on the first leg. Holding forward resumed movement. Pavers remained visible and the turn led to a continuous walkway. Sampled shadows have irregular leaf edges. No trunks were visible in the sampled walking line or across the open water. The aerial clearing margins need a separate mask audit. This run does not cover Lalbagh or mobile memory.

## HSR · I15

Compare [Haze aerial](evidence/pw28-Haze-fly.jpg) and [Rain aerial](evidence/pw28-Rain-fly.jpg), then [Haze landing](evidence/pw28-Haze-walk.jpg) and [Rain landing](evidence/pw28-Rain-walk.jpg). Each descent starts from a reload. The navigation HUD is hidden. GitHub and restore controls remain visible. The script retains intermediate frames locally because capture latency changes the altitude.

In both aerial views the road angles up to the right and meets the lateral road beside the large pale roofs. From the pavement the tan corner building on the left and the lamps ahead remain legible in rain. Rain darkens the blocks and adds wet highlights. A dark diagonal remains at upper left in flight. These observations are unblinded. Independent orientation and low-tier render-pass checks remain separate gates.
