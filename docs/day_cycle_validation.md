# Bengaluru day cycle validation

[Architecture and profiles](day_cycle.md) · [Agent-browser route](../e2e/day-cycle.sh) · [Simulation checks](../src/features/atlas/engine/living/day-cycle.test.ts)

## Walking views

Production Next.js, agent-browser with Chromium, 1280 × 800, 18 December 2026, Clear, default population. Each link opens a screenshot. Numbers are **nearby pedestrians / nearby motor vehicles** sampled from Environment. Animals are excluded. People and cars outside the view can still be simulated. For example, MG Road faces a short street ending at a building and has very little activity in frame.

| Location              | 08:35                                                | 19:30                                                | 02:15                                              |
| --------------------- | ---------------------------------------------------- | ---------------------------------------------------- | -------------------------------------------------- |
| HSR Layout, 27th Main | [148 / 95](visuals/day-cycle/HSR-08.jpg)             | [148 / 45](visuals/day-cycle/HSR-19.jpg)             | [9 / 4](visuals/day-cycle/HSR-02.jpg)              |
| Koramangala           | [148 / 89](visuals/day-cycle/Koramangala-08.jpg)     | [150 / 78](visuals/day-cycle/Koramangala-19.jpg)     | [10 / 6](visuals/day-cycle/Koramangala-02.jpg)     |
| Indiranagar           | [140 / 95](visuals/day-cycle/Indiranagar-08.jpg)     | [147 / 87](visuals/day-cycle/Indiranagar-19.jpg)     | [5 / 6](visuals/day-cycle/Indiranagar-02.jpg)      |
| MG Road               | [149 / 26](visuals/day-cycle/MG-Road-08.jpg)         | [150 / 12](visuals/day-cycle/MG-Road-19.jpg)         | [5 / 4](visuals/day-cycle/MG-Road-02.jpg)          |
| Whitefield            | [141 / 95](visuals/day-cycle/Whitefield-08.jpg)      | [147 / 37](visuals/day-cycle/Whitefield-19.jpg)      | [13 / 6](visuals/day-cycle/Whitefield-02.jpg)      |
| Electronic City       | [140 / 61](visuals/day-cycle/Electronic-City-08.jpg) | [146 / 18](visuals/day-cycle/Electronic-City-19.jpg) | [12 / 3](visuals/day-cycle/Electronic-City-02.jpg) |

HSR also covered [06:00 dawn](visuals/day-cycle/HSR-06.jpg), [13:00 lunch](visuals/day-cycle/HSR-13.jpg), [17:45 commute](visuals/day-cycle/HSR-17.jpg) and [22:15 night](visuals/day-cycle/HSR-22.jpg). The fruit stall has its shutter down at dawn, visible produce and sign spill at 19:30, and a closed shutter again at 22:15. Household windows dim separately. Indiranagar and Whitefield retain some passing actors after the switch, as expected for continuous movement. These images establish visible changes, not individual job identities.

Run the production server on port 3130 and execute `sh e2e/day-cycle.sh /tmp/atlas-day-new` with a fresh output directory. The script visits morning, late night and evening in that order, then samples four additional hours in HSR. It checks the phase, errors, console and resource failures. There were no recorded errors or failed requests. It waits 6.5 real seconds after changing the hour without Replay. Loading times, the order of visits and how long actors have been moving affect exact counts. This is a transition sample, not an equilibrium forecast.

## Continuity and performance

- The original time input requested a world replay. Regression tests reproduced the reset on seek and the reset of elapsed traffic time when switching profiles. The revised controls preserve the simulation timeline. Existing ride tests distinguish a deliberate replay from a time change.
- The first revision retained all 11 dawn workers at the evening sample in an accelerated HSR probe. In the revised continuous 3600× run on the released network at local metres (527, 241), 23 dawn workers remained at 07:00, one at 08:00 and none at noon. Motors numbered 7 at 03:00, 83 at 09:00, 91 at 18:00 and 13 the following midnight. Peak pool use was 247 slots. Unit tests also check actual stops, daylight shifts, demand, holiday overrides and seasonal park use.
- In North Bengaluru at 1,300 m on 25 December 2026 at 08:35, Calendar reported 517 estimated motors. Weekday reported 967. Both had zero detailed actors. The browser advanced at 3600×, then Pause held the clock across two samples over a second apart. Walk restored individual actors. Switching to Weekend removed the weekday rush label. Live time returned to the browser’s hour.
- The independent 1,600 m simulation probe returned 176 representative vehicles for 1,604 estimated motors with zero individual physics steps. Estimates cover the loaded graph around the camera. Cell edges and incomplete road data can truncate coverage. The estimate is not a count of visible cars.
- A 390 × 844 Chromium viewport checked the time input and dawn activity. This does not establish physical phone performance. The walking captures preceded a final fix for immediate Eco caps, deliberate replay while riding and three mission observation hints. None changes the walking capture path.
