#!/bin/sh
set -eu
export AGENT_BROWSER_SESSION="atlas-walk-soak-$$"
d=${1:?Supply a new output folder}
mkdir "$d"
ab(){ agent-browser "$@"; }
button(){ ab find role button click --exact --name "$1"; [ "$1" != Close ] || ab wait --fn '!document.querySelector("dialog")'; }
trap 'ab close >/dev/null' EXIT
ab --args "--enable-precise-memory-info,--js-flags=--expose-gc" open "${ATLAS_URL:-http://localhost:3130/}"
ab set viewport 1440 864
ab reload
ab wait --fn 'document.querySelector("[data-altitude]") && !document.querySelector("[role=status]")'
button Settings
button 'Restore defaults'
button Close
button Environment
ab fill 'input[type=date]' 2026-12-18
ab select '[aria-label=Season]' Winter
ab select 'dialog label.grid select:not([aria-label])' Clear
ab select '[aria-label="Day profile"]' Weekday
ab fill 'input[type=time]' 16:00
button Close
button Walk
ab wait --fn 'document.body.innerText.includes("1.7 m")'
for cycle in 1 2 3 4;do
 for place in 'Park · benches' 'Residential · zebra' 'Neighbourhood · verge' 'Service Road · crossing' 'Swabhiman Park';do
  button 'Bengaluru'
  button "$place"
  ab wait 2200
 done
 button Environment
 ab wait 400
 ab eval 'document.querySelector("[aria-label=\"Local activity\"]").innerText' > "$d/round-$cycle-actors.json"
 button Close
 ab eval '(async()=>{window.gc();await new Promise(r=>setTimeout(r,300));window.gc();return {MiB:performance.memory.usedJSHeapSize/1048576, glbs:performance.getEntriesByType("resource").filter(r=>r.name.endsWith(".glb")).length, failed:performance.getEntriesByType("resource").filter(r=>r.responseStatus>=400).length}})()' > "$d/round-$cycle.json"
done
button Fly
ab wait 1950
ab screenshot "$d/fly.png"
ab set viewport 820 1080
ab wait 800
ab screenshot "$d/tablet.png"
ab set viewport 390 844
button Walk
ab wait --fn 'Array.from(document.querySelectorAll("button")).some(b=>b.textContent.trim()==="Walk" && b.getAttribute("aria-pressed")==="true")'
button 'Bengaluru'
button 'Park · benches'
ab wait 2600
ab screenshot "$d/mobile.png"
button Environment
ab wait 650
ab eval 'document.querySelector("[aria-label=\"Local activity\"]").innerText' > "$d/mobile-actors.json"
button Close
ab eval "$(cat e2e/frame-sample.js)" > "$d/mobile-performance.json"
ab eval 'if (performance.getEntriesByType("resource").some(r=>r.responseStatus>=400)) throw Error("Failed district request")'
ab errors > "$d/errors.txt"
ab console > "$d/console.txt"
test ! -s "$d/errors.txt"
if grep -Ei '\[error\]|WebGL.*(error|failed)|GL_INVALID|context lost|shader compilation failed' "$d/console.txt"; then exit 1; fi
