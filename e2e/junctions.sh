#!/bin/sh
# Repeatable overhead junction checks at three flight levels.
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
weather Clear
levels(){
 ab wait 2200
 for height in 60 245 700; do
  ab select '[aria-label="Flight level"]' "$height"
  ab wait --fn "document.querySelector('[data-altitude]')?.dataset.altitude==='$height'"
  snap "$1-$height"
 done
}
button Bengaluru
ab wait '[data-tour]'
button 'Service Road · crossing'
levels crossing
ab press m
ab wait '[data-regions]'
if ! ab snapshot -i | grep -F 'button "Hebbal"' >/dev/null; then button 'North Bengaluru'; fi
button Hebbal
ab wait --fn 'document.querySelector("header").innerText.includes("Hebbal") && document.body.innerText.includes("77.59028° E") && document.querySelector("[data-altitude]")?.dataset.altitude==="270"'
levels hebbal
test -z "$(ab errors)"
