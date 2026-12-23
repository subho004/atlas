#!/bin/sh
# Matched HSR fly and Walk, then a regional landing across three rendering conditions.
set -eu
out=${1:?Supply a fresh folder}
mkdir "$out"
export AGENT_BROWSER_SESSION="atlas-frontage-$$" AGENT_BROWSER_SCREENSHOT_FORMAT=jpeg AGENT_BROWSER_SCREENSHOT_QUALITY=88
ab(){ agent-browser "$@"; }
button(){ ab find role button click --name "$1" --exact; [ "$1" != Close ] || ab wait --fn '!document.querySelector("dialog")'; }
snap(){ ab wait 1600; ab screenshot "$out/$1.jpg"; }
weather(){
 button Environment
 ab select 'dialog label.grid select:not([aria-label])' "$1"
 button Close
}
trap 'ab close >/dev/null' EXIT
ab open "${ATLAS_URL:-http://localhost:3130/}"
ab set viewport 1280 800
ab reload
ab wait --fn '!!document.querySelector("[data-altitude]") && !document.querySelector("[role=status]")'
button Environment
ab fill 'input[type=date]' 2026-12-18
ab fill 'input[type=time]' 14:15
button Pause
button Close
for sky in Clear Haze Rain;do weather "$sky";snap "home-$sky";done
button Walk
ab wait --fn 'document.body.innerText.includes("1.7 m")'
button Bengaluru
button '27th Main · shopfronts'
snap shops-wet
weather Clear
snap shops
button 'Third-person walking'
ab keydown Shift
ab keydown w
ab wait 460
ab screenshot "$out/stride.jpg"
ab keyup w
ab keyup Shift
snap stop
button Fly
ab wait 1600
for place in 'Cubbon Park' Whitefield Indiranagar;do
 ab click 'header button'
 ab wait '[data-regions]'
 case "$place" in
 "Cubbon Park") area="Central Bengaluru";;
 Whitefield) area="East Bengaluru";;
 Indiranagar) area="Southeast Bengaluru";;
 esac
 if ! ab snapshot -i | grep -F "button \"$place\"" >/dev/null; then button "$area";fi
 button "$place"
 ab wait 2950
 snap "$place-fly"
 button 'Walk near mapped roads'
 ab wait --fn 'document.body.innerText.includes("1.7 m")'
 ab wait 1600
 snap "$place-walk"
 ab eval 'document.body.innerText.slice(0,290)'
 button Fly
 ab wait 1800
done
test -z "$(ab errors)"
ab eval 'if(performance.getEntriesByType("resource").some(e=>e.responseStatus>=400)) throw Error("Failed resource")'
