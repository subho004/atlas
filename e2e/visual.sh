#!/bin/sh
set -eu
export AGENT_BROWSER_SESSION="atlas-visual-$$"
out="${1:?supply a local capture folder}"
mkdir -p "$out"
trap 'agent-browser console > "$out/console.txt"; agent-browser errors > "$out/errors.txt"; agent-browser close >/dev/null' EXIT
ab(){ agent-browser "$@"; }
button(){ ab find role button click --exact --name "$1"; [ "$1" != Close ] || ab wait --fn '!document.querySelector("dialog")'; }
place(){ button 'Bengaluru'; button "$1"; }
climate(){
 button Environment
 ab fill 'input[type=time]' "$1"
 ab select 'dialog label.grid select:not([aria-label])' "$2"
 button Close
}
capture(){
 ab wait --fn '!document.querySelector("dialog") && !document.querySelector("[role=status]")'
 # Allow streamed detail, exposure and weather to settle for the same interval.
 ab wait 2600
 ab screenshot "$out/$1.png"
 if [ -n "${2:-}" ]; then
 ab eval "$(cat e2e/frame-sample.js)" > "$out/$1.json"
 button Environment
 ab eval 'document.querySelector("[aria-label=\"Rendering performance\"],output").innerText' >> "$out/quality.txt"
 button Close
 fi
}
ab open "${ATLAS_URL:-http://localhost:3130}"
ab set viewport 1280 760
ab wait --fn 'document.querySelector("[data-altitude]") && !document.querySelector("[role=status]")'
button Environment
ab fill 'input[type=date]' 2026-12-18
ab select '[aria-label=Season]' Winter
ab fill 'input[type=time]' '15:20'
button Close
capture fly profile
button Walk
ab wait --fn 'document.body.innerText.includes("1.7 m")'
capture start
place '19th Main Road'
capture street profile
climate 17:35 Clear
capture golden
climate 19:30 Clear
capture night
climate 15:20 Rain
capture rain profile
climate 15:20 Clear
place 'Swabhiman Park'
capture park
place 'Agara Lake Trail'
capture trail
place 'Agara Lake · swim'
capture lake profile
ab wait --fn '!document.querySelector("dialog")'
button 'Third-person walking'
ab wait --fn 'document.querySelector("[aria-label=\"Third-person walking\"]").getAttribute("aria-pressed")==="false"'
place '27th Main · shopfronts'
capture market
place 'Auto-rickshaw route'
ab wait --fn 'performance.getEntriesByType("resource").some(r=>r.name.includes("/atlas/fleet-") || r.name.endsWith("/atlas/rickshaw.glb"))'
capture auto
ab wait 6300
capture yield
climate 16:00 Cloudy
capture overcast
climate 15:20 Clear
place 'Agara Lake · swim'
ab set viewport 820 1180
capture tablet profile
ab set viewport 390 844
capture mobile profile
ab eval 'if(performance.getEntriesByType("resource").some(e=>e.responseStatus>=400)) throw Error("Resource failed")'
ab errors > "$out/errors.txt"
ab console > "$out/console.txt"
test ! -s "$out/errors.txt"
if grep -Ei '\[error\]|WebGL.*(error|failed)|GL_INVALID|context lost' "$out/console.txt"; then exit 1; fi
