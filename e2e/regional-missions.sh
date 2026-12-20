#!/bin/sh
# Sample fixed search pins, camera endpoints and real streamed terrain.
set -eu
out="${1:?Supply a fresh output directory}"
mkdir "$out"
export AGENT_BROWSER_SESSION="atlas-bengaluru-$$"
ab(){ agent-browser "$@"; }
trap 'ab close >/dev/null' EXIT
ab open "${ATLAS_URL:-http://localhost:3130/}"
ab set viewport 1280 800
ab reload
ab wait --fn '!!document.querySelector("[data-altitude]") && !document.querySelector("[role=status]")'
ab press n
ab fill '[aria-label="Find a mission"]' 'From BTM to Koramangala'
ab find role button click --exact --name 'Start From BTM to Koramangala'
ab wait --fn '!document.querySelector("dialog[open]")'
visit(){
 ab press m
 ab fill 'input[type=search]' "$1"
 ab wait "[data-place-id=\"$2\"]"
 ab click "[data-place-id=\"$2\"]"
 ab wait --fn "document.body.innerText.includes('$3') && !!document.querySelector('[data-altitude=\"270\"]')"
}
visit 'BTM Layout Metro Station' 4dae8b87-9248-4103-afcc-d3941abe9003 77.60825
ab wait --fn 'document.body.innerText.includes("Find Nexus Mall Koramangala")'
ab screenshot "$out/first.png"
ab reload
ab wait --fn 'document.body.innerText.includes("Find Nexus Mall Koramangala") && !document.querySelector("[role=status]")'
visit 'Nexus Mall Koramangala' 5a13dd5d-8910-42a8-95e5-d2e79f57b346 77.61131
ab wait --fn 'JSON.parse(sessionStorage.getItem("atlas.discovery")).completed.includes("south-link")'
ab screenshot "$out/complete.png"
ab errors
