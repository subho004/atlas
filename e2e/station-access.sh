#!/bin/sh
# W16. Test mapped gate identity separately from pedestrian reachability.
set -eu
out=${1:?Supply a fresh output directory}
mkdir "$out"
export AGENT_BROWSER_SESSION="atlas-gates-$$"
ab(){ agent-browser "$@"; }
trap 'ab close >/dev/null' EXIT
ab open "${ATLAS_URL:-http://localhost:3130/}"
ab set viewport 1280 800
visit(){
  ab reload
  ab wait --fn '!!document.querySelector("[data-altitude]") && !document.querySelector("[role=status]")'
  ab press m
  ab find role button click --exact --name 'Show Bengaluru'
  ab wait '[aria-label="Metro station"]'
  ab select '[aria-label="Metro station"]' BIET
  ab click '[data-place-id="metro-BIET"]'
  ab wait --fn 'document.body.innerText.includes("3 mapped entrances") && document.body.innerText.includes("77.47281° E")'
  ab find text '3 mapped entrances' click
  ab wait --fn 'document.body.innerText.includes("No verified walking route")'
  ab screenshot "$out/$1-list.png"
  ab click "[data-place-id='node/$2']"
  ab wait --fn "document.body.innerText.includes('Madavara · $3') && document.body.innerText.includes('$4° E') && document.body.innerText.includes('No verified walking route')"
  ab wait "a[href='https://www.openstreetmap.org/node/$2']"
  ab eval 'document.body.innerText.slice(0,550)' > "$out/$1.txt"
  ab screenshot "$out/$1.png"
  test -z "$(ab errors)"
  ab eval 'if(performance.getEntriesByType("resource").some(e=>e.responseStatus>=400)) throw Error("Failed resource")'
}
visit a 12319830846 'Entrance A' 77.47234
visit unlabelled 12319830847 'Unlabelled entrance' 77.47264
visit b 12322821294 'Entrance B' 77.47355
