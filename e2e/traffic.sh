#!/bin/sh
set -eu
out=${1:?Fresh output directory}
mkdir "$out"
export AGENT_BROWSER_SESSION=traffic-$$
ab(){ agent-browser "$@"; }
button(){ ab find role button click --exact --name "$1"; [ "$1" != Close ] || ab wait --fn '!document.querySelector("dialog")'; }
trap 'ab close >/dev/null' EXIT
ab --args "--enable-precise-memory-info,--js-flags=--expose-gc" open "${ATLAS_URL:-http://localhost:3130/}"
ab set viewport 1280 800
ab reload
ab wait --fn '!!document.querySelector("[data-altitude]") && !document.querySelector("[role=status]")'
ab eval 'performance.setResourceTimingBufferSize(6000)'
button Environment
ab fill 'input[type=date]' 2026-12-18
ab fill 'input[type=time]' 08:35
ab select 'dialog label.grid select:not([aria-label])' Clear
button Close
button Walk
ab wait --fn 'document.body.innerText.includes("1.7 m")'
snap(){
 button Environment
 button Replay
 button Close
 ab wait 1500
 ab eval "$(cat e2e/frame-sample.js)" >"$out/$1.json"
 ab screenshot "$out/$1.png"
 button Environment
 ab eval 'document.querySelector("[aria-label=\"Local activity\"]").innerText' >"$out/$1.txt"
 button Close
 ab eval 'window.gc();Math.round(performance.memory.usedJSHeapSize/1048576)' >"$out/$1.heap"
}
tour(){
 ab press m
 button "$1"
 ab wait --fn '!document.querySelector("dialog")'
 snap "$2"
}
visit(){
 button Fly
 ab wait --fn 'document.querySelector("[data-altitude]")?.dataset.altitude==="270"'
 ab press m
 button "$1"
 button "$2"
 ab wait --fn '!!document.querySelector("[aria-label=\"Place details\"]") && document.querySelector("[data-altitude]")?.dataset.altitude==="270"'
 ab click '[aria-label="Dismiss place"]'
 button Walk
 ab wait --fn 'document.body.innerText.includes("1.7 m")'
 snap "$2"
}
tour 'Service Road · crossing' crossing
tour 'Residential · zebra' residential
tour 'Outer Ring Road · buses' arterial
tour '19th Main · cafés' shops
if [ "${TRAFFIC_CYCLE:-1}" != 0 ]; then
  tour '19th Main Road' junction
  for elapsed in 15 30 45 60; do
   ab wait 13000
   ab screenshot "$out/junction-$elapsed.png"
   button Environment
   ab eval 'document.querySelector("[aria-label=\"Local activity\"]").innerText' >"$out/junction-$elapsed.txt"
   button Close
  done
fi
visit 'Southeast Bengaluru' Indiranagar
visit 'North Bengaluru' Hebbal
visit 'South Bengaluru' 'Electronic City'
ab errors >"$out/errors"
ab console >"$out/console"
test ! -s "$out/errors"
if grep -Ei '\[error\]|GL_INVALID|context lost|shader compilation failed' "$out/console"; then exit 1; fi
ab eval 'if(performance.getEntriesByType("resource").some(r=>r.responseStatus>=400))throw Error("Failed request")'
