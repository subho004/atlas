#!/bin/sh
# Verify public controls and final camera positions on the running release.
set -eu
out="${1:?Supply a fresh capture directory}"
mkdir "$out"
export AGENT_BROWSER_SESSION="atlas-regions-$$"
ab(){ agent-browser "$@"; }
button(){ ab find role button click --name "$1" --exact; [ "$1" != Close ] || ab wait --fn '!document.querySelector("dialog")'; }
shot(){ ab screenshot "$out/$1.png"; }
places(){ ab press m; ab wait '[data-regions]'; }
arrival(){
  ab wait --fn "!document.querySelector('dialog') && document.querySelector('header').innerText.includes('$1') && Array.from(document.querySelectorAll('.font-mono')).some(e=>e.textContent.includes('$2° E')) && document.querySelector('[data-altitude]')?.dataset.altitude==='$3'"
}
visit(){
  places
  button "$1"
  button "$2"
  arrival "$2" "$3" 270
}
trap 'ab close >/dev/null' EXIT
ab open "${ATLAS_URL:-http://localhost:3130/}"
ab set viewport 1280 800
ab reload
ab wait --fn '!!document.querySelector("[data-altitude]") && !document.querySelector("[role=status]")'
button Bengaluru
ab wait --fn 'document.querySelectorAll("[data-regions] button[aria-expanded=false]").length===7'
shot collapsed
for region in South Central East Southeast North West Outskirts; do
  name="$region Bengaluru"
  if [ "$region" = Outskirts ]; then name='Bengaluru Outskirts'; fi
  button "$name"
  ab wait '[data-regions] button[aria-expanded=true]'
  case "$region" in South|East|North) shot "$region";; esac
  button "$name"
  ab wait --fn '!document.querySelector("[data-regions] button[aria-expanded=true]")'
done
button 'View North Bengaluru'
arrival 'North Bengaluru' 77.60827 1300
shot overview
visit 'South Bengaluru' 'HSR Layout' 77.63746
visit 'East Bengaluru' Whitefield 77.76141
shot neighbourhood
visit 'Southeast Bengaluru' Koramangala 77.61131
button 'Dismiss place'
visit 'Southeast Bengaluru' Indiranagar 77.65000
visit 'Central Bengaluru' 'MG Road' 77.60696
visit 'North Bengaluru' Hebbal 77.59028
button 'Dismiss place'
visit 'North Bengaluru' Yelahanka 77.59833
ab set viewport 390 844
visit 'South Bengaluru' 'Electronic City' 77.66872
visit 'Bengaluru Outskirts' Devanahalli 77.71183
places
ab fill 'input[type=search]' 'White field'
ab wait '[aria-label="Places near Whitefield"]'
button 'Places near Whitefield'
ab wait '[data-regions] button[data-place-id]'
ab wait --fn 'document.querySelector("dialog").scrollWidth<=document.querySelector("dialog").clientWidth'
shot local
ab errors >"$out/errors.txt"
ab console >"$out/console.txt"
test ! -s "$out/errors.txt"
ab eval 'if (performance.getEntriesByType("resource").some(r=>r.responseStatus>=400)) throw Error("Failed resource")'
