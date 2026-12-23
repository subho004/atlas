#!/bin/sh
set -eu
export AGENT_BROWSER_SESSION="atlas-people-$$"
out="${1:-/tmp/atlas-people-$$}"
trap 'agent-browser close >/dev/null' EXIT
mkdir -p "$out"
ab(){ agent-browser "$@"; }
button(){ ab find role button click --exact --name "$1"; [ "$1" != Close ] || ab wait --fn '!document.querySelector("dialog")'; }
ab --args "--enable-precise-memory-info,--js-flags=--expose-gc" open "${ATLAS_URL:-http://localhost:3130/}"
ab reload
ab set viewport 1440 864
ab wait --fn 'document.querySelector("[data-altitude]") && !document.querySelector("[role=status]")'
button Environment
ab fill 'input[type=date]' 2026-12-18
ab select '[aria-label=Season]' Winter
ab select 'dialog label.grid select:not([aria-label])' Clear
ab select '[aria-label="Day profile"]' Weekday
ab fill 'input[type=time]' '17:10'
button Close
button Settings
ab focus '[aria-label="Walking field of view"]'
ab press Home
button Close
button Walk
ab wait --fn 'document.body.innerText.includes("1.7 m")'
shoot(){
 button 'Bengaluru'
 button "$1"
 ab wait 1700
 button Environment
 ab fill 'input[type=time]' "$2"
 button Replay
 button Close
 ab wait 1650
 ab screenshot "$out/$3.png"
 ab wait 950
 ab screenshot "$out/$3-b.png"
 ab wait 1500
 ab screenshot "$out/$3-c.png"
 ab eval '(()=>{let mem=performance.memory.usedJSHeapSize; if(window.gc)window.gc();return [Math.round(mem/1048576),Math.round(performance.memory.usedJSHeapSize/1048576),typeof window.gc]})()' > "$out/$3-memory.json"
 if [ "$3" = cross ] && [ "${ATLAS_RECORD:-0}" = 1 ]; then
   button Environment
   button Replay
   button Close
   ab record start "$out/cross.mp4" --fps 30
   ab wait 8000
   ab record stop
 fi
 if [ "$3" = park ]; then
   ab wait --fn 'performance.getEntriesByType("resource").some(r=>r.name.includes("/atlas/portrait-") && r.responseStatus===200)'
   ab eval "$(cat e2e/frame-sample.js)" > "$out/$3-frames.json"
   if [ "${ATLAS_RECORD:-0}" = 1 ]; then
     button Environment
     button Replay
     button Close
     ab record start "$out/park.mp4" --fps 30
     ab wait 7000
     ab record stop
   fi
 fi
}
shoot 'Swabhiman Park' 17:10 park
shoot '27th Main · shopfronts' 08:35 fruit
shoot 'Outer Ring Road · buses' 08:35 bus
shoot 'Service Road · crossing' 12:30 cross
if [ "${ATLAS_RECORD:-0}" = 1 ]; then
 button 'Bengaluru'
 button '17th Cross Road'
 ab wait 1800
 button Environment
 ab fill 'input[type=time]' '08:35'
 button Replay
 ab wait --fn 'document.querySelector("[aria-label=\"Local activity\"]")?.textContent.includes("Morning rush")'
 ab eval 'document.querySelector("[aria-label=\"Local activity\"]").innerText' > "$out/flow.txt"
 button Close
 ab record start "$out/traffic.mp4" --fps 30
 ab wait 9000
 ab record stop
fi
button Environment
ab select 'dialog label.grid select:not([aria-label])' Rain
button Close
shoot '19th Main · cafés' 18:15 wet-cafes
test -z "$(ab errors)"
ab console > "$out/console.txt"
if grep -Ei '\[error\]|WebGL.*(error|failed)|GL_INVALID|context lost|shader compilation failed' "$out/console.txt"; then exit 1; fi
ab eval 'if(performance.getEntriesByType("resource").some(r=>r.responseStatus>=400)) throw Error("Resource failed")'
