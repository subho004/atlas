#!/bin/sh
# Real-time, full-scene checks of a rolling shutter and moving light on
# wet paving. All controls, including the clock, are the normal Walk UI.
set -eu
out="${1:?Supply a new capture folder}"
mkdir "$out"
export AGENT_BROWSER_SESSION="street-mechanics-$$"
ab(){ agent-browser "$@"; }
button(){ ab find role button click --exact --name "$1"; [ "$1" != Close ] || ab wait --fn '!document.querySelector("dialog")'; }
place(){ button 'Bengaluru'; button "$1"; }
clock(){ ab fill 'input[type=time]' "$1"; }
snap(){ ab screenshot "$out/$1.png"; }
trap 'ab close >/dev/null' EXIT
ab --args "--enable-precise-memory-info,--js-flags=--expose-gc" open "${ATLAS_URL:-http://localhost:3130/}"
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
clock 08:18
button Close
button Walk
ab wait --fn 'document.body.innerText.includes("1.7 m")'
place '27th Main · shopfronts'
ab wait 4200
snap closed
button Environment
clock 08:28
button Close
ab wait 2500
snap half
button Environment
clock 08:36
button Close
ab wait 2800
snap open
button Environment
clock 08:18
button Close
ab wait 4100
button Environment
ab record start "$out/roll.mp4" --fps 30
clock 08:36
button Close
ab wait 4600
ab record stop
button Environment
ab select 'dialog label.grid select:not([aria-label])' Rain
clock 19:10
button Close
ab wait 3200
snap shop-dusk
place '17th Cross Road'
ab wait 2700
button Environment
button Replay
button Close
ab record start "$out/lights.mp4" --fps 30
ab wait 7050
ab record stop
snap headlamps
ab eval "$(cat e2e/frame-sample.js)" >"$out/night-performance.json"
ab eval '(()=>{const before=performance.memory.usedJSHeapSize;window.gc();return {beforeMiB:Math.round(before/1048576),afterMiB:Math.round(performance.memory.usedJSHeapSize/1048576)}})()' >"$out/night-heap.json"
# Use the normal FOV to frame the upper lamp cable against the sky.
# Recheck the same rooms after turning and walking across the shopfront.
button Settings
button 'Restore defaults'
button Close
button Environment
ab select 'dialog label.grid select:not([aria-label])' Clear
ab select 'dialog label.flex select:not([aria-label])' High
clock 19:10
button Close
place '27th Main · shopfronts'
ab wait 1400
aim(){ ab mouse move 680 460; ab mouse down; ab mouse move "$1" "$2"; ab mouse up; }
aim 680 295
ab wait 700
snap cable-high
button Environment
ab select 'dialog label.flex select:not([aria-label])' Eco
button Close
ab wait 1300
snap cable-eco
aim 680 555
ab record start "$out/windows.mp4" --fps 30
ab keydown d
ab wait 2300
ab keyup d
ab keydown a
ab wait 2300
ab keyup a
ab record stop
ab errors >"$out/errors.txt"
ab console >"$out/console.txt"
test ! -s "$out/errors.txt"
if grep -Ei '\[error\]|WebGL.*(error|failed)|GL_INVALID|context lost|shader compilation failed' "$out/console.txt"; then exit 1; fi
ab eval 'if(performance.getEntriesByType("resource").some(r=>r.responseStatus>=400))throw Error("Failed request")'
