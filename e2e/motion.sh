#!/bin/sh
# Verify gait on actual paths, including two different naturally spawned dogs.
set -eu
out="${1:?Supply a new output directory}"
mkdir "$out"
export AGENT_BROWSER_SESSION="atlas-motion-$$"
ab(){ agent-browser "$@"; }
button(){ ab find role button click --exact --name "$1"; [ "$1" != Close ] || ab wait --fn '!document.querySelector("dialog")'; }
trap 'ab close >/dev/null' EXIT
ab open "${ATLAS_URL:-http://localhost:3130/}"
ab set viewport 1440 864
ab reload
ab wait --fn 'document.querySelector("[data-altitude]") && !document.querySelector("[role=status]")'
button Settings
button 'Restore defaults'
ab focus '[aria-label="Walking field of view"]'
ab press Home
button Close
button Environment
ab fill 'input[type=date]' 2026-12-18
ab select '[aria-label=Season]' Winter
ab select 'dialog label.grid select:not([aria-label])' Clear
ab select '[aria-label="Day profile"]' Weekday
ab select 'dialog label.flex select:not([aria-label])' High
ab fill 'input[type=time]' 13:45
button Close
button Walk
ab wait --fn 'document.body.innerText.includes("1.7 m")'
button 'Bengaluru'
button 'Swabhiman Park'
ab wait --fn 'document.body.innerText.includes("12.91111") && !document.querySelector("[role=status]")'
ab wait --fn 'performance.getEntriesByType("resource").some(r=>r.name.endsWith("/atlas/canine.glb") && r.responseStatus===200)'
for size in small large; do
 if [ "$size" = small ]; then
  ab keydown a
  ab wait 1450
  ab keyup a
  ab mouse move 750 390
  ab mouse down
  ab mouse move 932 477
  ab mouse up
 else
  button 'Bengaluru'
  button 'Swabhiman Park'
  ab wait --fn 'document.body.innerText.includes("12.91111") && !document.querySelector("[role=status]")'
  ab mouse move 750 390
  ab mouse down
  ab mouse move 728 482
  ab mouse up
 fi
 button Environment
 if [ "$size" = large ]; then ab fill 'input[type=time]' 16:05; fi
 button Replay
 ab wait --fn '/[1-9]\d* detailed/.test(document.querySelector("[aria-label=\"Local activity\"]")?.innerText)'
 button Close
 ab record start "$out/$size.mp4" --fps 30
 ab wait 8100
 ab record stop
done
button Settings
button 'Restore defaults'
button Close
button 'Bengaluru'
button 'Service Road · crossing'
ab wait --fn 'document.body.innerText.includes("12.90587") && !document.querySelector("[role=status]")'
button 'Third-person walking'
ab wait --fn 'performance.getEntriesByType("resource").some(r=>r.name.endsWith("/atlas/walker.glb"))'
ab mouse move 720 421
ab mouse down
ab mouse up
ab record start "$out/walker.mp4" --fps 30
ab keydown w
ab wait 1350
ab keyup w
ab keydown c
ab wait --fn 'document.body.innerText.includes("1.1 m")'
ab keyup c
ab wait 540
ab press Space
ab wait --fn 'document.querySelector("[aria-label=\"Third-person walking\"]").getAttribute("aria-pressed")==="true"'
ab wait 1100
ab keydown s
ab wait 1050
ab keyup s
ab keydown d
ab wait 920
ab keyup d
ab keydown w
ab wait 1000
ab keyup w
ab wait 800
ab record stop
ab errors >"$out/errors.txt"
ab console >"$out/console.txt"
test ! -s "$out/errors.txt"
if grep -Ei '\[error\]|WebGL.*(error|failed)|GL_INVALID|context lost|shader compilation failed' "$out/console.txt"; then exit 1; fi
ab eval 'if(performance.getEntriesByType("resource").some(r=>r.responseStatus>=400))throw Error("Failed request")'
