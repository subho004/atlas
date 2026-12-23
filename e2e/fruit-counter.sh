#!/bin/sh
# Approach the ST2 counter after closing, collect at noon and back out.
set -eu
out=${1:?Fresh folder}
mkdir "$out"
export AGENT_BROWSER_SESSION=fruit-$$
ab(){ agent-browser "$@"; }
button(){ ab find role button click --exact --name "$1"; [ "$1" != Close ] || ab wait --fn '!document.querySelector("dialog")'; }
trap 'ab close >/dev/null' EXIT
ab open "${ATLAS_URL:-http://localhost:3130/}"
ab set viewport 1280 800
ab wait --fn '!!document.querySelector("[data-altitude]") && !document.querySelector("[role=status]")'
button Walk
ab wait --fn 'document.body.innerText.includes("1.7 m")'
button Bengaluru
button '27th Main · shopfronts'
ab wait 2100
ab press n
ab fill '[aria-label="Find a mission"]' 'Fruit counter pickup'
button 'Start Fruit counter pickup'
timeOfDay(){
 button Environment
 ab fill 'input[type=time]' "$1"
 button Close
 ab wait 3800
}
timeOfDay 23:30
ab wait --fn 'document.body.innerText.includes("Simulated stall closed")'
ab screenshot "$out/closed.jpg"
timeOfDay 12:00
ab keydown w
ab wait --fn 'document.body.innerText.includes("Collect fruit basket")'
ab keyup w
ab screenshot "$out/collect.jpg"
button 'Collect fruit basket'
ab keydown s
ab wait --fn 'JSON.parse(sessionStorage.getItem("atlas.discovery")).completed.includes("city-basket")'
ab keyup s
ab screenshot "$out/return.jpg"
ab reload
ab wait --fn '!!document.querySelector("[data-altitude]") && !document.querySelector("[role=status]")'
ab eval 'if(!JSON.parse(sessionStorage.getItem("atlas.discovery")).completed.includes("city-basket")) throw Error("Lost progress")'
test -z "$(ab errors)"
