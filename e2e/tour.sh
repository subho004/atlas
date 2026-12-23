#!/bin/sh
# Track the narrow-screen cache across repeated relocations on a running server.
set -eu
export AGENT_BROWSER_SESSION=atlas-cache-$$
ab(){ agent-browser "$@"; }
trap 'agent-browser close >/dev/null' EXIT
button(){ ab find role button click --exact --name "$1"; [ "$1" != Close ] || ab wait --fn '!document.querySelector("dialog")'; }
if [ "${ATLAS_COLLECT:-0}" = 1 ]; then
 ab --args "--enable-precise-memory-info,--js-flags=--expose-gc" open "${ATLAS_URL:-http://localhost:3130}"
else
 ab open "${ATLAS_URL:-http://localhost:3130}"
fi
ab set viewport 820 1180
ab wait --fn 'document.querySelector("[data-altitude]") && !document.querySelector("[role=status]")'
button Environment
ab fill 'input[type=time]' '15:20'
ab select '[aria-label=Season]' Winter
button Close
ab wait --fn '!document.querySelector("dialog")'
button Walk
ab wait --fn 'document.body.innerText.includes("1.7 m")'
for i in 1 2 3; do
 for place in '27th Main · shopfronts' 'Swabhiman Park' 'Agara Lake Trail' 'Auto-rickshaw route'; do
 echo "Lap $i · $place"
 button 'Bengaluru'
 button "$place"
 ab wait 2250
 ab wait --fn '!document.querySelector("[role=status]")'
 button Environment
 ab eval 'JSON.stringify([document.querySelector("[aria-label=\"Rendering performance\"]").innerText,Math.floor(performance.memory.usedJSHeapSize/1048576)])'
 if [ "${ATLAS_COLLECT:-0}" = 1 ]; then
  ab eval '(()=>{if(typeof window.gc!=="function")throw Error("Heap collection unavailable");window.gc();return {retainedMiB:Math.round(performance.memory.usedJSHeapSize/1048576)}})()'
 fi
 button Close
 ab wait --fn '!document.querySelector("dialog")'
 done
done
test -z "$(ab errors)"
ab console
ab eval 'if(performance.getEntriesByType("resource").some(r=>r.responseStatus>=400)) throw Error("Resource failed")'
