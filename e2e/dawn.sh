#!/bin/sh
# Unlock the dawn walk through ordinary mission controls.
set -eu
out=${1:?Fresh folder}
mkdir "$out"
export AGENT_BROWSER_SESSION=dawn-$$
ab(){ agent-browser "$@"; }
button(){ ab find role button click --exact --name "$1"; [ "$1" != Close ] || ab wait --fn '!document.querySelector("dialog")'; }
trap 'ab close >/dev/null' EXIT
ab open "${ATLAS_URL:-http://localhost:3130/}"
ab set viewport 1280 800
ab wait --fn '!!document.querySelector("[data-altitude]") && !document.querySelector("[role=status]")'
ab press n
button 'Start A change of perspective'
ab press b
ab press n
button 'Start A name on the map'
ab press m
ab fill 'input[type=search]' urbanvault477
ab wait '[data-hit="place"]'
button 'Urban Vault 477'
ab wait --fn 'JSON.parse(sessionStorage.getItem("atlas.discovery")).completed.includes("find")'
ab wait 2000
button 'Dismiss place'
ab press n
ab fill '[aria-label="Find a mission"]' 'Before the city wakes'
button 'Start Before the city wakes'
button Walk
ab wait --fn 'document.body.innerText.includes("1.7 m")'
button Bengaluru
button 'Agara Lake Trail'
ab wait 2500
for hour in 20:00 06:20; do
 button Environment
 ab fill 'input[type=time]' "$hour"
 button Close
 ab wait 1000
 ab screenshot "$out/$hour.jpg"
done
ab keydown s
ab wait --fn 'JSON.parse(sessionStorage.getItem("atlas.discovery")).completed.includes("city-dawn")'
ab keyup s
ab screenshot "$out/finish.jpg"
ab eval 'document.body.innerText'
ab wait --fn 'JSON.parse(sessionStorage.getItem("atlas.discovery")).completed.includes("city-dawn")'
test -z "$(ab errors)"
