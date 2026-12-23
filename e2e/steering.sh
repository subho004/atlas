#!/bin/sh
# Real-time checks of cornering, lean and braking on
# city roads. All controls, including the clock, are the normal Walk UI.
set -eu
out="${1:?Supply a new capture folder}"
mkdir "$out"
export AGENT_BROWSER_SESSION="wheel-steering-$$"
ab(){ agent-browser "$@"; }
button(){ ab find role button click --exact --name "$1"; [ "$1" != Close ] || ab wait --fn '!document.querySelector("dialog")'; }
place(){ button 'Bengaluru'; button "$1"; }
clock(){ ab fill 'input[type=time]' "$1"; }
trap 'ab close >/dev/null' EXIT
ab open "${ATLAS_URL:-http://localhost:3130/}"
ab set viewport 1440 864
ab reload
ab wait --fn 'document.querySelector("[data-altitude]") && !document.querySelector("[role=status]")'
button Settings
button 'Restore defaults'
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
visit(){
  place "$1"
  ab wait 1400
  ab mouse move 720 400
  ab mouse down
  ab mouse move "$4" "$5"
  ab mouse up
  button Environment
  clock "$2"
  ab wait 850
  button Replay
  button Close
  ab record start "$out/$3.mp4" --fps 30
  ab wait 6180
  ab record stop
}
visit '19th Main Road' 11:35 turn 777 480
visit '19th Main Road' 08:35 lean 777 480
visit '17th Cross Road' 08:35 braking 610 448
ab errors >"$out/errors.txt"
ab console >"$out/console.txt"
test ! -s "$out/errors.txt"
if grep -Ei '\[error\]|WebGL.*(error|failed)|GL_INVALID|context lost|shader compilation failed' "$out/console.txt"; then exit 1; fi
ab eval 'if(performance.getEntriesByType("resource").some(r=>r.responseStatus>=400))throw Error("Failed request")'
