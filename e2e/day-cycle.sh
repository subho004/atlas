#!/bin/sh
set -eu
out="${1:?Supply a fresh capture directory}"
mkdir "$out"
export AGENT_BROWSER_SESSION=day-$$
ab(){ agent-browser "$@"; }
button(){ ab find role button click --exact --name "$1"; [ "$1" != Close ] || ab wait --fn '!document.querySelector("dialog")'; }
trap 'ab close >/dev/null' EXIT
ab open "${ATLAS_URL:-http://localhost:3130/}"
ab set viewport 1280 800
ab reload
ab wait --fn '!!document.querySelector("[data-altitude]") && !document.querySelector("[role=status]")'
button Environment
ab fill 'input[type=date]' 2026-12-18
ab select 'dialog label.grid select:not([aria-label])' Clear
button Close
visit(){
 if [ "$1" != HSR ]; then
 button Fly
 ab wait --fn 'document.querySelector("[data-altitude]")?.dataset.altitude==="270"'
 ab press m
 button "$2"
 button "$1"
 ab wait --fn '!!document.querySelector("[aria-label=\"Place details\"]") && document.querySelector("[data-altitude]")?.dataset.altitude==="270"'
 ab click '[aria-label="Dismiss place"]'
 fi
 button Walk
 ab wait --fn 'document.body.innerText.includes("1.7 m")'
 if [ "$1" = HSR ]; then ab press m; button '27th Main · shopfronts'; ab wait --fn '!document.querySelector("dialog")'; fi
 times="08:35 02:15 19:30"
 if [ "$1" = HSR ]; then times="$times 06:00 13:00 17:45 22:15"; fi
 for h in $times; do
 button Environment
 ab fill 'input[type=time]' "$h"
 button Close
 # Sample after the shutter travel and several normal population passes.
 ab wait 6500
 ab screenshot "$out/$1-${h%:*}.png"
 button Environment
 ab eval 'document.querySelector("[aria-label=\"Local activity\"]").innerText' >"$out/$1-${h%:*}.txt"
 case "$h" in
  08:35) phase="Morning rush";;
  02:15) phase="Late night";;
  19:30) phase="Evening";;
  06:00) phase="Dawn";;
  13:00) phase="Midday";;
  17:45) phase="Evening rush";;
  22:15) phase="Night";;
 esac
 grep -q "$phase" "$out/$1-${h%:*}.txt"
 button Close
 done
}
visit HSR
visit Koramangala 'Southeast Bengaluru'
visit Indiranagar 'Southeast Bengaluru'
visit 'MG Road' 'Central Bengaluru'
visit Whitefield 'East Bengaluru'
visit 'Electronic City' 'South Bengaluru'
ab errors >"$out/errors"
ab console >"$out/console"

test ! -s "$out/errors"
if grep -Ei '\[error\]|GL_INVALID|context lost|shader compilation failed' "$out/console"; then exit 1; fi
ab eval 'if(performance.getEntriesByType("resource").some(r=>r.responseStatus>=400))throw Error("Failed request")'
