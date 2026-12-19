#!/bin/sh
# Run from the project root. Each case gets a clean navigation. No test
# clock or instrumentation ever runs during a live performance sample.
set -eu
out="${1:?Supply a new destination directory}"
mkdir "$out"
ab(){ agent-browser "$@"; }
button(){ ab find role button click --exact --name "$1"; }
agent-browser --version >"$out/version.txt"
run(){
 id="$1" place="$2" time="$3" weather="$4"
 shift 4
 export AGENT_BROWSER_SESSION="atlas-realism-$$-$id"
 trap 'ab close >/dev/null' EXIT
 ab --args "--enable-precise-memory-info,--js-flags=--expose-gc" open "${ATLAS_URL:-http://localhost:3130/}"
 ab set viewport 1440 864
 ab reload
 ab wait --fn 'document.querySelector("[data-altitude]") && !document.querySelector("[role=status]")'
 button Settings
 button 'Restore defaults'
 ab wait --fn 'document.querySelector("[aria-label=\"Walking field of view\"]").value==="72"'
 button Close
 button Environment
 ab fill 'input[type=date]' 2026-12-18
 ab select '[aria-label=Season]' Winter
 ab select 'dialog label.grid select:not([aria-label])' "$weather"
 ab select '[aria-label="Day profile"]' Weekday
 ab fill 'input[type=time]' "$time"
 ab wait --fn 'document.querySelector("[aria-label=\"Population density\"]").value==="100"'
 button Close
 button Walk
 ab wait --fn 'document.body.innerText.includes("1.7 m")'
 button 'HSR Layout'
 button "$place"
 ab wait 1900
 button Environment
 ab select 'dialog label.flex select:not([aria-label])' Auto
 button Replay
 ab wait --fn '/[1-9]\d* detailed/.test(document.querySelector("[aria-label=\"Local activity\"]")?.innerText)'
 ab eval 'document.querySelector("[aria-label=\"Local activity\"]").innerText' >"$out/$id-activity.json"
 button Close
 ab eval "$(cat e2e/frame-sample.js)" >"$out/$id-performance.json"
 ab screenshot "$out/$id-default.png"
 ab eval '(()=>{const c=document.querySelector(".cesium-widget canvas"); const before=performance.memory.usedJSHeapSize; window.gc(); return {width:c.width,height:c.height,beforeMiB:Math.round(before/1048576),afterMiB:Math.round(performance.memory.usedJSHeapSize/1048576),browser:navigator.userAgent}})()' >"$out/$id-heap.json"
 button Settings
 ab focus '[aria-label="Walking field of view"]'
 ab press Home
 ab wait --fn 'document.querySelector("[aria-label=\"Walking field of view\"]").value==="45"'
 button Close
 button Environment
 ab select 'dialog label.flex select:not([aria-label])' High
 ab wait --fn 'document.querySelector("[aria-label=\"Rendering performance\"]").innerText.includes("1.3×")'
 button Replay
 button Close
 ab record start "$out/$id.mp4" --fps 30
 ab wait 8000
 ab record stop
 button Environment
 ab eval "$(cat e2e/replay-clock.js)"
 for tick in "$@"; do
   ab eval "window.captureAtlasTick($tick)" >"$out/$id-$tick.json"
   ab screenshot "$out/$id-$tick.png"
 done
 ab errors >"$out/$id-errors.txt"
 ab console >"$out/$id-console.txt"
 test ! -s "$out/$id-errors.txt"
 if grep -Ei '\[error\]|WebGL.*(error|failed)|GL_INVALID|context lost|shader compilation failed' "$out/$id-console.txt"; then exit 1; fi
 ab eval 'if(performance.getEntriesByType("resource").some(r=>r.responseStatus>=400))throw Error("Failed request")'
 ab close
 trap - EXIT
}
run taxi 'Service Road · crossing' 12:30 Clear 48 56 64 110
run front '17th Cross Road' 08:35 Rain 35 84 140
run face 'Swabhiman Park' 17:10 Clear 38 70 93 145 270 400 430
run stride '27th Main · shopfronts' 08:35 Clear 30 42 54 108
node e2e/realism-report.mjs "$out"
