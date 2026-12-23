#!/bin/sh
set -eu
out="${1:?Supply a new capture directory}"
mkdir "$out"
export AGENT_BROWSER_SESSION="intel-$$"
ab(){ agent-browser "$@"; }
button(){ ab find role button click --exact --name "$1"; [ "$1" != Close ] || ab wait --fn '!document.querySelector("dialog")'; }
trap 'ab close >/dev/null' EXIT
ab open "${ATLAS_URL:-http://localhost:3130/}"
ab set viewport 1360 860
ab reload
ab wait --fn '!!document.querySelector("[data-altitude]") && !document.querySelector("[role=status]")'
button 'City Intelligence'
ab wait '[aria-label="Map layer"]'
capture(){
 ab wait 1400
 ab screenshot "$out/$1.png"
 ab wait --fn '!!document.querySelector("[data-altitude]")'
}
capture density
ab find role checkbox click --name '3D heights'
ab find role checkbox click --name 'Simulated traffic'
capture heights
ab mouse move 595 599
ab mouse down
ab mouse up
ab get text '[aria-label="Location inspection"]'
ab eval "$(cat e2e/frame-sample.js)"
ab select '[aria-label="Map layer"]' 3
ab find role checkbox click --name '3D heights'
ab select '[aria-label="Neighbourhood 2"]' Yelahanka
button 'View Yelahanka'
ab wait 2200
capture lake
ab select '[aria-label="Map layer"]' 9
ab select '[aria-label="Minimum colour band"]' 2
ab select '[aria-label="Neighbourhood 2"]' Whitefield
button 'View Whitefield'
ab wait 2200
ab find role checkbox click --name '3D heights'
capture population
ab mouse move 680 430
ab mouse down
ab mouse up
ab wait '[aria-label="Location inspection"]'
button 'Save observation'
ab wait '[aria-label="Saved observation"]'
ab get text '[aria-label="Field notebook"]' | grep -F 'Whitefield'
ab get text '[aria-label="Map data source"]' | grep -F '22 Jun 2020'
capture saved
before=$(ab get text '[aria-label="Location inspection"] strong')
for hour in 08:35 02:30; do
 button Environment
 ab fill 'input[type=time]' "$hour"
 button Close
 ab wait '[aria-label="Location inspection"]'
 ab wait 1400
 test "$before" = "$(ab get text '[aria-label="Location inspection"] strong')"
 ab get text '[aria-label="Map data source"]' | grep -F '22 Jun 2020'
 ab get text '[aria-label="City intelligence"]' | grep -o '[0-9]* active vehicles'
 ab screenshot "$out/clock-${hour%:*}.png"
done
ab find role checkbox click --name '3D heights'
ab select '[aria-label="Map layer"]' 16
ab select '[aria-label="Neighbourhood 1"]' 'MG Road'
button 'View MG Road'
ab wait 2200
capture corridor
ab select '[aria-label="Flight level"]' 60
ab wait 2800
ab select '[aria-label="Map layer"]' 12
ab eval 'const r=document.querySelector("aside[aria-label=\"City intelligence\"] input[type=range]"); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(r,"35"); r.dispatchEvent(new Event("input",{bubbles:true}))'
capture retail
for layer in 1 2 4 5 6 7 10 11 13 14 15; do
 ab select '[aria-label="Map layer"]' "$layer"
 ab wait 200
done
ab set viewport 390 844
ab select '[aria-label="Map layer"]' 8
capture mobile
button Explore
capture explore
ab set viewport 1360 860
ab reload
ab wait --fn '!!document.querySelector("[data-altitude]") && !document.querySelector("[role=status]")'
button 'City Intelligence'
ab wait '[aria-label="Saved observation"]'
button 'Revisit'
ab wait --fn 'Array.from(document.querySelectorAll("span.font-mono")).some(s => /12\.99[456]/.test(s.innerText) && s.innerText.includes("77.76"))'
ab get text '[aria-label="Map data source"]' | grep -F '22 Jun 2020'
ab get text '[aria-label="Location inspection"]' | grep -F 'people/km²'
capture revisit
button 'Remove'
ab wait --fn '!document.querySelector("[aria-label=\"Saved observation\"]")'
button Explore
ab console | tail -c 800
ab errors | tail -c 400
