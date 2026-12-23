#!/bin/sh
# Run from the project root. Each case gets a clean navigation. No test
# clock or instrumentation ever runs during a live performance sample.
set -eu
out="${1:?Supply a new destination directory}"
suite=${2:-default}
mkdir "$out"
ab(){ agent-browser "$@"; }
button(){ ab find role button click --exact --name "$1"; [ "$1" != Close ] || ab wait --fn '!document.querySelector("dialog")'; }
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
 button 'Bengaluru'
 case "$place" in
   'Go Pizza'|'Urban Vault'|'Aston Service Apartments'|'CK Pearl Complex'|'Nandini Milk Shop')
     ab fill '[aria-label="Search Bengaluru places"]' "$place"
     case "$place" in
       'Urban Vault') idref=bb059d73-b763-4ea0-9efc-27eeafb3a673 ;;
       'Go Pizza') idref=8d017045-eecd-4137-9f4f-9f57090528b8 ;;
       'Nandini Milk Shop') idref=5713f944-3072-4c47-8def-280c9a4db1d5 ;;
       'Aston Service Apartments') idref=ed5ff2be-071e-4c9f-9f99-11468de24eb9 ;;
       'CK Pearl Complex') idref=71e65cb2-ade0-4b39-8ea1-9f75311a2feb ;;
     esac
     ab wait "[data-place-id='$idref']"
     ab click "[data-place-id='$idref']" ;;
   *) button "$place" ;;
 esac
 ab wait 1900
 button Environment
 ab select 'dialog label.flex select:not([aria-label])' Auto
 button Replay
 ab wait --fn '/[1-9]\d* detailed/.test(document.querySelector("[aria-label=\"Local activity\"]")?.innerText)'
 ab eval 'document.querySelector("[aria-label=\"Local activity\"]").innerText' >"$out/$id-activity.json"
 button Close
 ab eval "$(cat e2e/frame-sample.js)" >"$out/$id-performance.json"
 if [ "$suite" = world ]; then
   ab eval "$(cat e2e/gpu-sample.js)" >"$out/$id-gpu.json"
 fi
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
 if [ "$suite" != workwear ] && [ "$suite" != fleet ]; then
   ab record start "$out/$id.mp4" --fps 30
   case "$id" in
     park|cow) ab wait 14500 ;;
     *) ab wait 8000 ;;
   esac
   ab record stop
 fi
 button Environment
 ab eval "$(cat e2e/replay-clock.js)"
 for tick in "$@"; do
   ab eval "window.captureAtlasTick($tick)" >"$out/$id-$tick.json"
   ab screenshot "$out/$id-$tick.png"
 done
 if [ "$suite" = fleet ]; then
   ab eval '(()=>{const files=performance.getEntriesByType("resource").map(r=>r.name.split("/").pop()).filter(name=>/^(fleet-|rickshaw)/.test(name));if(!files.includes("fleet-views.webp"))throw Error("Missing fleet sheet");return [...new Set(files)].sort()})()' >"$out/$id-assets.json"
 fi
 ab errors >"$out/$id-errors.txt"
 ab console >"$out/$id-console.txt"
 test ! -s "$out/$id-errors.txt"
 if grep -Ei '\[error\]|WebGL.*(error|failed)|GL_INVALID|context lost|shader compilation failed' "$out/$id-console.txt"; then exit 1; fi
 ab eval 'if(performance.getEntriesByType("resource").some(r=>r.responseStatus>=400))throw Error("Failed request")'
 ab close
 trap - EXIT
}
# Real district encounters, with native video before the fixed clock.
if [ "$suite" = world ]; then
 run face 'Swabhiman Park' 17:10 Clear 38 70 93 145 270 400 430
 run dog 'Neighbourhood · verge' 07:15 Clear 6 25 45 63 82 112 164
 run bench 'Park · benches' 16:00 Clear 16 42 91 135
 run park 'Park · birds' 16:30 Clear 25 100 195 210 230 255
 run cow 'Residential · zebra' 08:15 Clear 65 88 107 135 160 195 240
 run auto 'Auto-rickshaw route' 07:35 Clear 10 16 24 36 47
 run sport 'Service Road · crossing' 17:35 Clear 16 26 32 39 46
 run stride '27th Main · shopfronts' 08:35 Clear 30 42 54 108
 run taxi 'Service Road · crossing' 12:30 Clear 25 48 56 64
 run night 'Service Road · crossing' 20:35 Clear 30 60 90
 run rain '17th Cross Road' 08:35 Rain 35 84 140
 exit 0
fi
# Compare moving and parked profiles at fixed camera angles and replay times.
if [ "$suite" = fleet ]; then
 run bus 'Outer Ring Road · buses' 08:35 Clear 10 41 70 105
 run taxi 'Service Road · crossing' 12:30 Clear 25 48 56 64
 run sport 'Service Road · crossing' 17:35 Clear 16 26 32 39 46
 run retro 'Service Road · crossing' 13:35 Clear 42 50 56 60 64 72
 run auto 'Auto-rickshaw route' 07:35 Clear 10 16 24 36 47
 run goods 'Outer Ring Road · buses' 15:05 Clear 12 16 24 32
 run car '17th Cross Road' 07:50 Clear 14 22 28 36
 exit 0
fi
# Workwear is a separate set of stills. Keep the four scored film
# sequences and their report comparable to the original release.
if [ "$suite" = workwear ]; then
 run office '27th Main · shopfronts' 08:35 Clear 25 40 54 96 147 179
 run cafe '19th Main · cafés' 12:30 Clear 35 65 96 130 177 225
 run park 'Swabhiman Park' 17:30 Clear 19 24 49 66 82
 run kurta 'Urban Vault' 08:00 Clear 4 30 48 67 98
 run swiggy '17th Cross Road' 15:00 Clear 19 20 21 23
 run zomato '17th Cross Road' 17:45 Clear 40 42 43 45
 run pizza 'Go Pizza' 18:15 Clear 80 105 112 124 146 156 168 185
 run blinkit 'Nandini Milk Shop' 14:00 Clear 55 68 76 80
 run zepto '17th Cross Road' 20:00 Clear 22 24 27 29
 run orange 'Aston Service Apartments' 13:30 Clear 12 25 35 44 52 60
 run red 'CK Pearl Complex' 13:00 Clear 10 22 36 44 55 68
 exit 0
fi
run taxi 'Service Road · crossing' 12:30 Clear 48 56 64 110
run front '17th Cross Road' 08:35 Rain 35 84 140
run face 'Swabhiman Park' 17:10 Clear 38 70 93 145 270 400 430
run stride '27th Main · shopfronts' 08:35 Clear 30 42 54 108
node e2e/realism-report.mjs "$out"
