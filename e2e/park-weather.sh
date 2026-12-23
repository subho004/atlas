#!/bin/sh
# Equal camera poses in two weather states, then two connected Cubbon footpaths.
set -eu
out=${1:?Supply a fresh folder}
mkdir "$out"
export AGENT_BROWSER_SESSION="atlas-pw-$$" AGENT_BROWSER_SCREENSHOT_FORMAT=jpeg AGENT_BROWSER_SCREENSHOT_QUALITY=88
ab(){ agent-browser "$@"; }
button(){ ab find role button click --name "$1" --exact; [ "$1" != Close ] || ab wait --fn '!document.querySelector("dialog")'; }
snap(){ ab wait 1000; ab screenshot "$out/$1.jpg"; }
pose(){ ab eval 'document.body.innerText.slice(0,200)'; }
turn(){
 ab mouse move "$1" 400
 ab mouse down
 ab mouse move "$2" 400
 ab mouse up
 ab wait 600
 pose
}
trap 'ab close >/dev/null' EXIT
ab open "${ATLAS_URL:-http://localhost:3130/}"
ab set viewport 1280 800
for sky in Haze Rain Clear; do
 ab reload
 ab wait --fn '!!document.querySelector("[data-altitude]") && !document.querySelector("[role=status]")'
 button Environment
 ab fill 'input[type=date]' 2026-12-18
 ab fill 'input[type=time]' 14:15
 button Pause
 ab select 'dialog label.grid select:not([aria-label])' "$sky"
 button Close
 if [ "$sky" = Clear ]; then break; fi
 ab press h
 snap "$sky-fly"
 ab press h
 button Walk
 ab press h
 ab wait 550
 ab screenshot "$out/$sky-descent.jpg"
 ab wait 2000
 snap "$sky-walk"
 ab press h
done
ab click 'header button'
ab wait '[data-regions]'
button 'Central Bengaluru'
button 'Cubbon Park'
ab wait 3200
snap park
button 'Walk near mapped roads'
ab wait --fn 'document.body.innerText.includes("1.7 m")'
ab wait 1800
button 'Dismiss place'
snap entry
# Local metres in obstacles/-3_3, heading 205 degrees to the westbound turn.
ab wait --fn 'document.body.innerText.includes("12.97701° N · 77.59534° E")'
turn 1020 317
ab keydown w
ab wait 3500
ab screenshot "$out/first.jpg"
ab wait --fn 'document.body.innerText.includes("12.97687°")'
ab keyup w
snap junction
pose
ab wait --fn '/12[.]9768[567]° N · 77[.]5952[678]° E/.test(document.body.innerText)'
turn 400 721
ab keydown w
ab wait 6500
ab keyup w
snap second
pose
ab wait --fn '/12[.]976(8[6-9]|90)° N · 77[.]5951[2-9]° E/.test(document.body.innerText)'
test -z "$(ab errors)"
ab eval 'if(performance.getEntriesByType("resource").some(e=>e.responseStatus>=400)) throw Error("Failed resource")'
