#!/bin/sh
# Use a new directory for screenshots from the same production release.
set -eu
out="${1:?Supply a new capture directory}"
mkdir "$out"
export AGENT_BROWSER_SESSION="atlas-heights-$$"
ab(){ agent-browser "$@"; }
button(){ ab find role button click --exact --name "$1"; [ "$1" != Close ] || ab wait --fn '!document.querySelector("dialog")'; }
trap 'ab close >/dev/null' EXIT
ab open "${ATLAS_URL:-http://localhost:3130/}"
ab set viewport 1280 800
ab reload
ab wait --fn '!!document.querySelector("[data-altitude]") && !document.querySelector("[role=status]")'
check(){
  button Bengaluru
  ab fill '[aria-label="Search Bengaluru places"]' "$1"
  ab wait "[data-place-id='$2']"
  ab click "[data-place-id='$2']"
  ab wait --fn "document.querySelector('[aria-label=\"Building accuracy\"]')?.innerText.includes('· $3 m · 2023 satellite estimate')"
  ab get text '[aria-label="Building accuracy"]'
  ab eval "$(cat e2e/frame-sample.js)" > "$out/$4.json"
  ab screenshot "$out/$4.png"
  button 'Dismiss place'
}
check 'SperogenX Biosciences' 0f611b4a-5b52-4505-9f70-bdfe467c20bd 8.5 south
check 'Sri Balaji Sunflower Apartments' f2a29909-7e8a-4850-8c71-bdba9163b250 18 east
check 'Vaastu Greens' 78162e55-592f-460a-a23f-393e0dd90dbe 19 west
check 'Vipfancynumber' fee06fa7-f2a5-4a6d-893d-0e33e8f9dfa9 5.5 north
check 'Bawars Inn' da2a46b8-6010-402f-bc58-c525b6884e9c 14 central
ab errors > "$out/errors.txt"
test ! -s "$out/errors.txt"
ab eval 'if(performance.getEntriesByType("resource").some(r=>r.responseStatus>=400 && r.name.includes("/atlas/")))throw Error("Map request failed")'
