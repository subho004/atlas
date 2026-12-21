# My missions

Press **N**, open **My missions** and choose **Create mission**. Give the route a title and optionally add a description, difficulty and time limit. Zero minutes means untimed. Choose a start and one to nine more places using Bengaluru search. Each destination can have an objective and instructions. Use the arrows to reorder stops. Moving a stop to the start makes it a visit.

Save the mission and choose **Start**. Use the compass and distance in the mission card, or **Go to stop** for a visit. Open the lightbulb to read the author's instructions. The instructions are hints. Only the displayed objective determines progress. Finish or abandon the current run before starting another.

Try [Garden to office](garden-to-office.json) with **Import JSON**. Visit Cubbon Park, continue to Urban Vault 468 in HSR Layout, then change the weather using Environment. This route has a five-minute limit.

## Supported objectives

| Objective       | Evidence                                                                                                          |
| --------------- | ----------------------------------------------------------------------------------------------------------------- |
| Visit           | Atlas detects a stable position within 90 m. Fly and Walk both work.                                              |
| Discover        | Select the matching POI in Places and wait for arrival. Atlas matches its source ID, including when names repeat. |
| Explore on foot | Visit then accumulate 25 m of walking within 180 m of the stop.                                                   |
| Ride an auto    | Board an auto, ride at least 25 m, exit and visit the destination. The ride may cover any part of the journey.    |
| Observe traffic | Visit then see a simulated vehicle nearby within the observation range. Switch to Walk or descend to Street.      |
| Change weather  | Visit then change weather within 180 m.                                                                           |

The builder compiles these actions to existing mission events. Auto access depends on the street network and local activity. Atlas does not guarantee a direct auto route, available vehicle or accessible entrance for each destination. No passenger completion signals exist for bus or metro rides. These options stay hidden.

## Storage and sharing

Up to 40 definitions are saved in this browser under `atlas.missions.v1`. Active steps, history and completions use the current tab's `atlas.discovery` session. A reload rechecks places and preserves the original wall-clock deadline. Interrupted rides resume at boarding. Timers continue with the menu open or the tab hidden. Custom missions give no points or additional credit toward campaign unlocks.

Use **Export JSON** to share one definition. It includes the place searches, names, coordinates, author text and objectives. Check those details before sharing. No account, public upload or automatic publishing is involved. A recipient imports the file and starts with fresh progress. Browser storage is origin-specific and can be cleared or restricted. Keep exported backups. See [MDN on browser storage](https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage).

Version 1 accepts JSON files up to 64 KiB. The strict schema accepts only known actions and bounded fields. No executable event rules, rewards or progress are imported. Save, import, start and active-session restoration check each POI against the current index by ID, name, coverage and coordinates. Walk and traffic steps require a mapped street within 150 m. Traffic requires a width of at least 3 m. Temporary feature restrictions can block or interrupt a run. Duplicate titles and identical ordered place/action sequences are rejected. A newer search release can invalidate a saved route. Recreate affected routes from current results.

## Verification

Run `sh e2e/my-missions.sh /tmp/atlas-personal` from the project root with a fresh output directory. Set `ATLAS_URL` to test another deployment. The script uses agent-browser to create the sample, save, start, navigate, reload mid-run, finish, check completion, export, reject a duplicate, delete and reimport at 390 × 844. This passed on the Next production server and local Cloudflare static export. Unit tests cover cancellation, storage errors, timed expiry, exact discovery, auto boarding and ride interruption, unsupported objectives and isolation from catalogue unlocks.
