#!/bin/sh
# Verify the location follows navigation even after dismissing a place.
set -eu
out="${1:?Supply a new capture directory}"
mkdir "$out"
export AGENT_BROWSER_SESSION="atlas-position-$$"
ab(){ agent-browser "$@"; }
button(){ ab find role button click --exact --name "$1"; [ "$1" != Close ] || ab wait --fn '!document.querySelector("dialog")'; }
trap 'ab close >/dev/null' EXIT
ab open "${ATLAS_URL:-http://localhost:3130/}"
ab set viewport 1280 800
ab reload
ab wait --fn '!!document.querySelector("[data-altitude]") && !document.querySelector("[role=status]")'
chip='button[aria-label^="Current location:"]'
ab wait "$chip"
ab click "$chip"
ab wait '[aria-label="Current location"]'
ab get text '[aria-label="Current location"]' | grep 'HSR Layout'
button Close
button Walk
ab wait --fn 'document.body.innerText.includes("1.7 m")'
ab press m
button '19th Main Road'
ab wait --fn 'document.querySelector(`button[aria-label^="Current location:"]`)?.innerText.includes("77.644") && !document.querySelector("dialog,[role=status]")'
ab get text "$chip" | grep Road
ab screenshot "$out/street.png"
button Fly
ab wait --fn '!document.querySelector("[role=status]") && !!document.querySelector("[data-altitude]")'
ab press m
button 'East Bengaluru'
button Whitefield
ab wait --fn 'document.querySelector(`button[aria-label^="Current location:"]`)?.innerText.includes("77.76141° E") && !document.querySelector("[role=status]")'
button 'Dismiss place'
ab get text "$chip" | grep Whitefield
ab screenshot "$out/east.png"
ab set viewport 390 844
ab wait --fn 'document.querySelector("[data-location]").innerText.includes("Whitefield")'
ab screenshot "$out/mobile.png"
button Bengaluru
ab get text '[aria-label="Current location"]' | grep 'Whitefield Railway Station'
ab eval 'if(document.querySelector("dialog").scrollWidth>document.querySelector("dialog").clientWidth)throw Error("Places overflow")'
ab screenshot "$out/places.png"
ab errors > "$out/errors.txt"
test ! -s "$out/errors.txt"
