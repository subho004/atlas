#!/bin/sh
# Use a new directory for screenshots from the same production release.
set -eu
out="${1:?Supply a new capture directory}"
mkdir "$out"
export AGENT_BROWSER_SESSION="atlas-accuracy-$$"
ab(){ agent-browser "$@"; }
button(){ ab find role button click --exact --name "$1"; [ "$1" != Close ] || ab wait --fn '!document.querySelector("dialog")'; }
trap 'ab close >/dev/null' EXIT
ab open "${ATLAS_URL:-http://localhost:3130/}"
ab set viewport 1360 860
ab reload
ab wait --fn '!!document.querySelector("[data-altitude]") && !document.querySelector("[role=status]")'
button Bengaluru
ab fill '[aria-label="Search Bengaluru places"]' 'Urban Vault 468'
ab wait '[data-place-id="cityinfo-8d4ig27"]'
ab press Enter
ab wait --fn 'document.querySelector(`[aria-label="Building accuracy"]`)?.innerText.includes("OSM check")'
ab get text '[aria-label="Place details"]' | grep -F 'Urban Vault 468'
ab get text '[aria-label="Building accuracy"]' | grep -F '10.4 m away.'
ab wait --fn 'document.body.innerText.includes("77.64964°")'
ab screenshot "$out/urban-vault.png"
ab set viewport 390 844
ab eval 'if(document.documentElement.scrollWidth>innerWidth)throw Error("Mobile overflow")'
ab screenshot "$out/urban-vault-mobile.png"
ab set viewport 1360 860
button 'Dismiss place'
button 'City Intelligence'
ab wait '[aria-label="Map layer"]'
ab find role checkbox click --name '3D heights'
ab wait --fn 'document.body.innerText.includes("Building accuracy")'
ab find role checkbox click --name 'Building accuracy'
ab wait --fn 'document.body.innerText.includes("HSR · ") && document.body.innerText.includes("OSM heights updated")'
inspect(){
  ab eval "$(cat e2e/frame-sample.js)" > "$out/$1.json"
  ab mouse move 680 430
  ab mouse down
  ab mouse up
  ab wait --fn '!!document.querySelector(`[aria-label="Location inspection"]`) && !document.body.innerText.includes("Loading local heights")'
  ab get text '[aria-label="Location inspection"]'
  ab screenshot "$out/$1.png"
  button 'Clear inspection'
}
inspect hsr
ab find role checkbox click --name 'Building accuracy'
ab find role checkbox click --name '3D heights'
button Explore
button Bengaluru
ab fill '[aria-label="Search Bengaluru places"]' 'Whitefield Railway Station'
ab wait '[data-place-id="f427713e-4008-40f3-8817-58530ef7146f"]'
ab click '[data-place-id="f427713e-4008-40f3-8817-58530ef7146f"]'
ab wait --fn 'document.body.innerText.includes("Regional view") && document.body.innerText.includes("OSM check") && document.body.innerText.includes("77.76141° E") && !document.body.innerText.includes("Checking footprint")'
ab get text '[aria-label="Building accuracy"]' | grep -E 'outside mapped buildings|Footprint at pin|Linked building'
ab screenshot "$out/whitefield-place.png"
button 'Dismiss place'
button 'City Intelligence'
ab wait '[aria-label="Map layer"]'
ab find role checkbox click --name '3D heights'
ab find role checkbox click --name 'Building accuracy'
ab wait --fn 'document.body.innerText.includes("Tile 6_4") && document.body.innerText.includes("source heights ·") && document.body.innerText.includes("from floors ·")'
inspect whitefield
button Explore
check_edit(){
  button Bengaluru
  ab fill '[aria-label="Search Bengaluru places"]' "$1"
  ab wait "[data-place-id='$2']"
  ab click "[data-place-id='$2']"
  ab wait --fn "document.querySelector('[aria-label=\"Building accuracy\"]')?.innerText.includes('$3')"
  ab get text '[aria-label="Building accuracy"]'
  ab eval "$(cat e2e/frame-sample.js)" > "$out/$4.json"
  ab screenshot "$out/$4.png"
  button 'Dismiss place'
}
check_edit 'Astro Maison Douce' 5a4de9c5-282d-4ddd-9e9f-74e716f8c81c 'way/1428812048' height
check_edit 'Tooth Craft Dental Clinic' 142946b5-8a40-432e-8431-66d0ee8ff8a2 'way/1591854610' footprint
button Walk
ab wait --fn 'document.body.innerText.includes("1.7 m")'
ab eval "$(cat e2e/frame-sample.js)" > "$out/walk.json"
ab screenshot "$out/walk.png"
ab errors > "$out/errors.txt"
ab console > "$out/console.txt"
test ! -s "$out/errors.txt"
ab eval 'if(performance.getEntriesByType("resource").some(r=>r.responseStatus>=400 && r.name.includes("/atlas/")))throw Error("Map request failed")'
