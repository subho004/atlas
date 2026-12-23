#!/bin/sh
# Reproduce search and navigation using the ordinary Atlas controls.
set -eu
out="${1:?Supply a new capture directory}"
mkdir "$out"
export AGENT_BROWSER_SESSION="atlas-places-$$"
ab(){ agent-browser "$@"; }
button(){ ab find role button click --exact --name "$1"; [ "$1" != Close ] || ab wait --fn '!document.querySelector("dialog")'; }
search(){ ab fill '[aria-label="Search Bengaluru places"]' "$1"; }
ready(){ ab wait --fn 'document.querySelector("[data-altitude]") && !document.querySelector("[role=status]")'; }
trap 'ab close >/dev/null' EXIT
ab open "${ATLAS_URL:-http://localhost:3130/}"
ab set viewport 1280 800
ab reload
ready
button 'Bengaluru'
for query in 'Urban Vault 468' 'UrbanVault-468' 'urbanvault468'; do
  search "$query"
  ab wait '[data-place-id="cityinfo-8d4ig27"]'
  ab eval 'if(document.querySelector("button[data-hit]")?.dataset.placeId!=="cityinfo-8d4ig27") throw Error("Incorrect branch")'
done
ab press Enter
ab wait --fn 'document.querySelector(`[aria-label="Place details"]`)?.innerText.includes("Urban Vault 468")'
ab screenshot "$out/468.png"
button 'Dismiss place'
button 'Bengaluru'
for query in 'Urban Vault 99999' 'UrbanVault-99999' 'urbanvault99999'; do
  search "$query"
  ab wait 'button[data-hit="alternative"]'
  ab eval 'if(!document.querySelector("dialog").innerText.includes("No verified number match") || document.querySelector("button[data-hit=place]")) throw Error("Unsupported number presented as verified")'
  if [ "$query" = 'Urban Vault 99999' ];then ab screenshot "$out/related.png";fi
done
search 'Urban Vault 1515'
ab wait '[data-place-id="4503b63c-2754-4f22-a966-e1bc4667061b"]'
ab press Enter
ab wait --fn 'document.body.innerText.includes("77.64497°") && document.body.innerText.includes("12.91280°")'
ab wait 600
ab screenshot "$out/fly.png"
button 'Dismiss place'
ab mouse move 645 380
ab mouse down
ab mouse up
ab wait --fn 'document.body.innerText.includes("1515, 19th Main Rd")'
ab screenshot "$out/picked.png"
button 'Bengaluru'
ab select 'dialog select' view
search 'urban vault'
ab wait '[data-place-id="4503b63c-2754-4f22-a966-e1bc4667061b"]'
ab screenshot "$out/view.png"
button Close
button Walk
ab wait --fn 'document.body.innerText.includes("1.7 m")'
button 'Bengaluru'
search 'Nandni Milk Shop'
ab wait '[data-place-id="5713f944-3072-4c47-8def-280c9a4db1d5"]'
ab click '[data-place-id="5713f944-3072-4c47-8def-280c9a4db1d5"]'
ab wait --fn 'document.body.innerText.includes("Nandini Milk Shop") && document.body.innerText.includes("77.638")'
ab wait 1100
ab screenshot "$out/walk.png"
ab set viewport 390 844
ab reload
ready
button 'Bengaluru'
search 'HSR layout bda comp'
ab wait '[data-place-id="geometry-bb7a8cbd11f5bf2aaa196ec0"]'
ab screenshot "$out/partial.png"
search 'Whitefield Railway Station'
ab wait '[data-place-id="f427713e-4008-40f3-8817-58530ef7146f"]'
ab press Enter
ab wait --fn 'document.body.innerText.includes("Regional view") && document.querySelector("header").innerText.includes("Bengaluru")'
ab screenshot "$out/city.png"
button 'Dismiss place'
button 'Bengaluru'
button 'Find places on map'
button 'Find places near this point'
ab wait 'button[data-hit="place"]'
ab screenshot "$out/map.png"
button 'Show more'
ab wait --fn 'document.querySelectorAll("button[data-hit]").length===20'
ab eval 'if(document.documentElement.scrollWidth>innerWidth)throw Error("Mobile overflow")'
ab eval 'if(performance.getEntriesByType("resource").some(r=>r.responseStatus>=400))throw Error("Request failed")'
ab errors >"$out/errors.txt"
ab console >"$out/console.txt"
test ! -s "$out/errors.txt"
