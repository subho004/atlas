#!/bin/sh
set -eu
# Run from the repository root. Replay once at native speed before stepping
# the real renderer through the same two directions of park foot traffic.
out="${1:?Supply a new capture folder}"
mkdir "$out"
export AGENT_BROWSER_SESSION="atlas-detour-$$"
ab(){ agent-browser "$@"; }
button(){ ab find role button click --exact --name "$1"; [ "$1" != Close ] || ab wait --fn '!document.querySelector("dialog")'; }
trap 'ab close >/dev/null' EXIT
ab --args "--enable-precise-memory-info" open "${ATLAS_URL:-http://localhost:3130/}"
ab set viewport 1440 864
ab reload
ab wait --fn 'document.querySelector("[data-altitude]") && !document.querySelector("[role=status]")'
button Environment
ab fill 'input[type=date]' 2026-12-18
ab select '[aria-label=Season]' Winter
ab select 'dialog label.grid select:not([aria-label])' Clear
ab select '[aria-label="Day profile"]' Weekday
ab fill 'input[type=time]' '17:10'
ab select 'dialog label.flex select:not([aria-label])' High
button Close
button Walk
ab wait --fn 'document.body.innerText.includes("1.7 m")'
button 'Bengaluru'
button 'Swabhiman Park'
ab wait 1700
button 'Third-person walking'
ab wait 1600
button Environment
button Replay
button Close
ab wait 4600
ab eval "$(cat e2e/frame-sample.js)" > "$out/frames.json"
if [ "${ATLAS_RECORD:-0}" = 1 ]; then
  button Environment
  button Replay
  button Close
  ab record start "$out/passing.mp4" --fps 30
  ab wait 15000
  ab record stop
fi
button Environment
ab eval "$(cat e2e/replay-clock.js)"
for tick in 72 113 147 168 187 213 244 290; do
 ab eval "window.captureAtlasTick($tick)" >"$out/pass-$tick.json"
 ab screenshot "$out/pass-$tick.png"
done
ab errors > "$out/errors.txt"
ab console > "$out/console.txt"
test ! -s "$out/errors.txt"
if grep -Ei '\[error\]|WebGL.*(error|failed)|GL_INVALID|context lost|shader compilation failed' "$out/console.txt"; then exit 1; fi
ab eval 'if(performance.getEntriesByType("resource").some(r=>r.responseStatus>=400))throw Error("Failed request")'
