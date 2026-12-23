#!/bin/sh
set -eu
out="${1:?Supply a fresh capture directory}"
mkdir "$out"
export AGENT_BROWSER_SESSION=outings-$$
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
ab fill 'input[type=time]' 08:35
button Close
visit(){
 if [ "$1" != HSR ]; then
  button Fly
  ab wait --fn 'document.querySelector("[data-altitude]")?.dataset.altitude==="270"'
  ab press m
  if [ "$1" = BDA ]; then
   ab fill 'input[aria-label="Search Bengaluru places"]' 'HSR BDA Bus Stop'
   ab wait '[data-place-id="a298557f-0001-466d-840a-19d203b11368"]'
   ab click '[data-place-id="a298557f-0001-466d-840a-19d203b11368"]'
  else
   button "$2"
   button "$1"
  fi
  ab wait --fn '!!document.querySelector("[aria-label=\"Place details\"]") && document.querySelector("[data-altitude]")?.dataset.altitude==="270"'
  ab click '[aria-label="Dismiss place"]'
 fi
 button Walk
 ab wait --fn 'document.body.innerText.includes("1.7 m")'
 if [ "$1" = HSR ]; then ab press m; button '27th Main · shopfronts'; ab wait --fn '!document.querySelector("dialog")'; fi
 button Environment
 button Replay
 button Close
 ab wait 5500
 ab screenshot "$out/$1.png"
 button Environment
 ab eval 'document.querySelector("[aria-label=\"Local activity\"]").innerText' >"$out/$1.txt"
 button Close
}
visit HSR
visit BDA
visit 'Cubbon Park' 'Central Bengaluru'
visit 'MG Road' 'Central Bengaluru'
visit Koramangala 'Southeast Bengaluru'
visit Whitefield 'East Bengaluru'
# Keep the same simulation running to sample arrivals and departures.
for sample in 2 3 4; do
 ab wait 5500
 ab screenshot "$out/Whitefield-$sample.png"
 button Environment
 ab eval 'document.querySelector("[aria-label=\"Local activity\"]").innerText' >>"$out/Whitefield.txt"
 button Close
done
ab errors >"$out/errors"
ab console >"$out/console"
test ! -s "$out/errors"
if grep -Ei '\[error\]|GL_INVALID|context lost|shader compilation failed' "$out/console"; then exit 1; fi
ab eval 'if(performance.getEntriesByType("resource").some(r=>r.responseStatus>=400))throw Error("Failed request")'
