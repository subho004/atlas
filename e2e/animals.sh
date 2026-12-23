#!/bin/sh
# Record naturally spawned animals in Walk mode. The graph, date and viewport determine the shots.
set -eu
out="${1:?Supply a new output directory}"
mkdir "$out"
export AGENT_BROWSER_SESSION="atlas-animals-$$"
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
visit(){
 place=$1 time=$2 animal=$3 x=$4 y=$5
 button 'Bengaluru'
 button "$place"
 ab wait 480
 if [ "$animal" = goat ] || [ "$animal" = cat ]; then
   ab keydown s
   ab wait 740
   ab keyup s
   ab wait 320
   ab keydown d
   if [ "$animal" = goat ]; then ab wait 1720; else ab wait 1080; fi
   ab keyup d
   ab wait 470
 fi
 ab mouse move 720 400
 ab mouse down
 ab mouse move "$x" "$y"
 ab mouse up
 button Environment
 ab fill 'input[type=time]' "$time"
 button Replay
 ab wait 2100
 ab wait --fn "performance.getEntriesByType('resource').some(r=>r.name.endsWith('/atlas/$animal.glb') && r.responseStatus===200)"
 button Close
 ab eval "$(cat e2e/frame-sample.js)" >"$out/$animal-performance.json"
 button Environment
 button Replay
 button Close
 ab record start "$out/$animal.mp4" --fps 30
 ab wait 7750
 ab record stop
}
visit 'Yellow Line · viaduct' 11:35 cow 795 529
visit '17th Cross Road' 07:20 goat 1016 511
visit '17th Cross Road' 13:05 cat 1002 537
ab errors >"$out/errors.txt"
ab console >"$out/console.txt"
test ! -s "$out/errors.txt"
if grep -Ei '\[error\]|WebGL.*(error|failed)|GL_INVALID|context lost|shader compilation failed' "$out/console.txt"; then exit 1; fi
ab eval 'if(performance.getEntriesByType("resource").some(r=>r.responseStatus>=400))throw Error("Failed request")'
