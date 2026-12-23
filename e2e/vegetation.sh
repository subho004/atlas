#!/bin/sh
# Matched Walk, overhead and mobile views of the six inferred growth forms.
set -eu
out="${1:?Supply a new capture directory}"
mkdir "$out"
export AGENT_BROWSER_SESSION="atlas-vegetation-$$"
ab(){ agent-browser "$@"; }
button(){ ab find role button click --exact --name "$1"; [ "$1" != Close ] || ab wait --fn '!document.querySelector("dialog")'; }
snap(){ ab screenshot "$out/$1.png"; }
view(){
  button 'Bengaluru'
  button "$1"
  ab wait 2000
  snap "$2"
}
aim(){
  ab mouse move 680 460
  ab mouse down
  ab mouse move "$1" "$2"
  ab mouse up
  ab wait 600
  snap "$3"
}
quality(){
  button Environment
  ab select 'dialog label.flex select:not([aria-label])' "$1"
  button Close
}
profile(){ ab eval "$(cat e2e/frame-sample.js)" >"$out/$1.json"; }
trap 'ab close >/dev/null' EXIT
ab open "${ATLAS_URL:-http://localhost:3130/}"
ab set viewport 1440 864
ab reload
ab wait --fn 'document.querySelector("[data-altitude]") && !document.querySelector("[role=status]")'
button Settings
button 'Restore defaults'
button Close
button Environment
ab fill 'input[type=date]' 2026-12-18
ab select '[aria-label=Season]' Winter
ab select 'dialog label.grid select:not([aria-label])' Clear
ab select 'dialog label.flex select:not([aria-label])' High
ab fill 'input[type=time]' 15:20
button Close
ab wait 2500
snap fly
button Walk
ab wait --fn 'document.body.innerText.includes("1.7 m")'
view 'Swabhiman Park' park
profile park
aim 680 553 turf
aim 220 390 grove
view 'Agara Lake Trail' lake
aim 680 394 shore
view '19th Main Road' road
view '17th Cross Road' cross
view '27th Main Road' avenue
quality Eco
view 'Swabhiman Park' eco
ab set viewport 390 844
ab wait 1500
snap mobile
quality Auto
ab wait 2100
snap auto-phone
profile auto-phone
ab set viewport 1440 864
quality High
view 'HSR Friends Park' friends
aim 680 362 forks
aim 680 648 lawn
if [ "${ATLAS_RECORD:-0}" = 1 ]; then
  aim 680 345 ahead
  ab record start "$out/park.mp4" --fps 30
  ab keydown w
  ab wait 4300
  ab keyup w
  ab record stop
fi
view 'Sector 2 Park' sector
aim 680 366 tops
button Environment
ab select '[aria-label=Season]' Summer
button Close
view 'HSR Friends Park' summer
button Environment
ab select '[aria-label=Season]' Monsoon
ab select 'dialog label.grid select:not([aria-label])' Rain
button Close
view 'Swabhiman Park' rain
button Environment
ab fill 'input[type=time]' 19:10
button Close
ab wait 1500
snap night
ab errors >"$out/errors.txt"
ab console >"$out/console.txt"
test ! -s "$out/errors.txt"
if grep -Ei '\[error\]|WebGL.*(error|failed)|GL_INVALID|context lost|shader compilation failed' "$out/console.txt"; then exit 1; fi
ab eval 'if(performance.getEntriesByType("resource").some(r=>r.responseStatus>=400))throw Error("Failed request")'
