#!/bin/sh
set -eu
out="${1:?Supply a new capture directory}"
mkdir "$out"
export AGENT_BROWSER_SESSION="construction-$$"
ab(){ agent-browser "$@"; }
button(){ ab find role button click --exact --name "$1"; [ "$1" != Close ] || ab wait --fn '!document.querySelector("dialog")'; }
trap 'ab close >/dev/null' EXIT
ab open "${ATLAS_URL:-http://localhost:3130/}"
ab set viewport 1280 800
ab reload
ab wait --fn '!!document.querySelector("[data-altitude]") && !document.querySelector("[role=status]")'
clock(){
 button Environment
 ab fill 'input[type=date]' "$1"
 ab fill 'input[type=time]' 10:00
 ab select 'dialog label.grid select:not([aria-label])' "${2:-Clear}"
 button '1×'
 button Close
}
visit(){
 ab wait --fn '!document.querySelector("dialog[open]")'
 button Bengaluru
 ab wait '[data-tour]'
 button "Construction demo · $1"
}
capture(){
 ab wait --fn "document.querySelector('[aria-label=\"Simulated construction\"]')?.textContent.includes('$1')"
 ab wait 1800
 ab screenshot "$out/$2.png"
}
ab press n
button 'Start A change of perspective'
ab wait --fn '!document.querySelector("dialog[open]")'
ab press b
ab wait --fn 'JSON.parse(sessionStorage.getItem("atlas.discovery")||"{}").completed?.includes("lens")'
ab press b
ab press n
ab fill '[aria-label="Find a mission"]' 'From crane to kerb'
button 'Start From crane to kerb'
ab wait --fn '!document.querySelector("dialog[open]")'
clock 2026-12-18
visit East
capture 'Concrete frame' aerial
button Walk
ab wait --fn 'document.body.innerText.includes("1.7 m")'
visit East
capture 'Day shift' street
ab wait --fn 'JSON.parse(sessionStorage.getItem("atlas.discovery")||"{}").completed?.includes("site-survey")'
if [ "${ATLAS_RECORD:-0}" = 1 ]; then
 ab record start "$out/crew.mp4" --fps 24
 ab wait 8000
 ab record stop
fi
visit North
capture Foundation north
clock 2026-12-18 Rain
capture 'Rain hold' rain
button Environment
ab select 'dialog label.grid select:not([aria-label])' Clear
ab find role button click --name 'Exterior finish'
button Close
capture 'Exterior finish' finish
clock 2027-10-18
capture Completed handover
ab set viewport 390 844
ab wait 900
ab screenshot "$out/phone.png"
ab set viewport 1280 800
clock 2026-12-18
capture Foundation return
ab errors >"$out/errors"
ab console >"$out/console"
test ! -s "$out/errors"
if grep -Ei '\[error\]|GL_INVALID|context lost|shader compilation failed' "$out/console"; then exit 1; fi
ab eval 'if(performance.getEntriesByType("resource").some(r=>r.responseStatus>=400))throw Error("Failed request")'
