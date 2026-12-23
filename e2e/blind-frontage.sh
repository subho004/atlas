#!/bin/sh
# Give the reviewer only the images in deck/. Withhold the randomized key.
set -eu
out=${1:?Supply a fresh folder}
mkdir "$out"
mkdir "$out/deck"
export AGENT_BROWSER_SESSION="atlas-blind-$$" AGENT_BROWSER_SCREENSHOT_FORMAT=jpeg AGENT_BROWSER_SCREENSHOT_QUALITY=90
ab(){ agent-browser "$@"; }
button(){ ab find role button click --name "$1" --exact; [ "$1" != Close ] || ab wait --fn '!document.querySelector("dialog")'; }
trap 'ab close >/dev/null' EXIT
node --input-type=module > "$out/order" <<'JS'
import { randomInt } from 'node:crypto';
const labels = [...'ABCDEFGHIJ'];
while(labels.length) console.log(labels.splice(randomInt(labels.length),1)[0]);
JS
ab open "${ATLAS_URL:-http://localhost:3130/}"
ab set viewport 1440 900
ab reload
ab wait --fn '!!document.querySelector("[data-altitude]") && !document.querySelector("[role=status]")'
button Environment
ab fill 'input[type=date]' 2026-12-18
ab fill 'input[type=time]' 14:15
ab select 'dialog label.grid select:not([aria-label])' Clear
button Pause
button Close
i=0
for place in '27th Main · shopfronts' '19th Main Road' '17th Cross Road' 'Auto-rickshaw route' 'Service Road · crossing' 'Residential · zebra' '19th Main · cafés' 'Outer Ring Road · buses' '27th Main Road' 'Neighbourhood · verge'; do
 i=$((i+1))
 roof=$(sed -n "${i}p" "$out/order")
 button Walk
 ab wait --fn 'document.body.innerText.includes("1.7 m")'
 button Bengaluru
 button "$place"
 ab wait --fn '!document.querySelector("dialog") && !document.querySelector("[role=status]")'
 ab press h
 ab wait 1500
 ab screenshot "$out/deck/street-$i.jpg"
 ab press v
 ab wait 2200
 ab screenshot "$out/deck/roof-$roof.jpg"
 ab press h
 ab wait --fn 'document.querySelector("[data-altitude]")?.dataset.altitude==="270"'
 printf '%s\t%s\t%s\n' "$i" "$roof" "$place" >> "$out/key.tsv"
done
test -z "$(ab errors)"
ab eval 'if(performance.getEntriesByType("resource").some(e=>e.responseStatus>=400)) throw Error("Failed resource")'
# Eliminate capture-order hints when exporting the deck by modification date.
touch -t 202612181415 "$out"/deck/*.jpg
