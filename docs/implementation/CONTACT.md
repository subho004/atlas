# Player contact checks • I04 and I07

From the repository root with the production app on port 3130, run
`sh e2e/contact.sh /tmp/atlas-contact-$(date +%s)` and
`pnpm exec vitest run --maxWorkers=1 biped.test threshold.test`.
The browser run saves JPEGs, frame timing JSON and HUD coordinates in the fresh
output directory. Review each sequence in order. The script checks movement and
retreat, page errors and visible HTTP error statuses. A passing log cannot
identify clipped geometry by itself.

## Service Road crossing • ST5

At 11:35 IST on 18 December 2026 in Clear / High, third-person Walk began
at 12.90587 N, 77.62990 E. W followed by Shift+W took the player from the
pavement over the edge onto the zebra stripes. After release the player
settled at 12.90586 N, 77.62986 E in both runs. At 1.3 s and 1.6 s the boots
remained visible against the road with alternating legs. No burial was apparent
in those samples. The 30 and 60 Hz runs use controlled animation timestamps,
so they say nothing about native frame rate. The HUD rounds to five decimals.
The 5 cm slip limit and 1 mm penetration limit on a 15 cm step are checked
separately by the numerical biped tests.

## 27th Main shopfronts • ST2

At 08:36 IST on the same date, first-person Walk faced the fruit display
at 12.90992 N, 77.65196 E. Both walking and sprinting produced “Path blocked”
at 77.65187 E and backed out to 77.65189 E on S. Glass frames stayed in front
of the display, though its backing texture looked coarse at this distance.

An early strafe left the camera short of the warning at 5.1 s. Repeating
with A held during the last second of the W approach tested contact at an
angle. The player slid to 12.90991 N, stopped at the same longitude and
retreated with the display case still visible. The browser checks one shop.
The ten display spans in the threshold test come from the tileset and run
through Rapier on isolated flat ground. All 11 focused tests passed.
Nine additional in-world displays still need visual review.
