#!/bin/sh
# Local save, actual navigation, session recovery and file exchange.
set -eu
out="${1:?Supply an unused capture directory}"
mkdir "$out"
export AGENT_BROWSER_SESSION="my-missions-$$"
ab(){ agent-browser "$@"; }
button(){ ab find role button click --exact --name "$1"; [ "$1" != Close ] || ab wait --fn '!document.querySelector("dialog")'; }
ready(){ ab wait --fn '!!document.querySelector("[data-altitude]") && !document.querySelector("[role=status]")'; }
progress(){ ab wait --fn "JSON.parse(sessionStorage.getItem('atlas.discovery')||'{}').$1"; }
trap 'ab close >/dev/null' EXIT
ab open "${ATLAS_URL:-http://localhost:3130/}"
ab set viewport 1360 860
ab reload
ready
if [ "${ATLAS_ROUTE_REPLAY:-0}" = 1 ]; then
 # At the 27th Main walk viewpoint, the second stop begins just outside 90 m.
 cat > "$out/walk.json" <<'ROUTE'
{"version":1,"mission":{"title":"Main Road walk","description":"","difficulty":"Easy","limit":0,"stops":[
 {"id":"67e171d1-b98b-44d5-982a-32459e1bb06d","name":"Houzlook","query":"Houzlook","x":1184.21,"y":-1135.23,"action":"visit","instructions":""},
 {"id":"793365f8-f12f-4b19-bd0a-6d0c16d5aad8","name":"Krypton Fitness Club, HSR Layout","query":"Krypton Fitness Club","x":1213.48,"y":-1054.4,"action":"visit","instructions":""}
]}}
ROUTE
 button Walk
 ab wait --fn 'document.body.innerText.includes("1.7 m")'
 for action in Start Replay; do
  ab press m
  button '27th Main Road'
  ab wait 750
  ab press n
  button 'My missions'
  if [ "$action" = Start ]; then ab upload 'input[type=file]' "$out/walk.json"; fi
  ab wait "[aria-label=\"$action Main Road walk\"]"
  button "$action Main Road walk"
  progress 'step===1'
  if [ "$action" = Start ]; then
   ab keydown w
   ab wait 3000
   ab keyup w
   progress 'history[0]?.travel==="Continuous walk"'
  else
   button 'Go to stop'
   progress 'history[0]?.travel==="Assisted"'
  fi
 done
 ab press n
 button 'Discovery profile'
 ab find text "Recent mission history" click --exact
 ab wait --fn 'document.body.innerText.includes("Completed · Continuous walk") && document.body.innerText.includes("Replayed · Assisted")'
 ab screenshot "$out/replay.png"
 test -z "$(ab errors)"
 exit 0
fi
ab press n
button 'My missions'
button 'Create mission'
ab fill '[aria-label="Mission title"]' 'Garden to office'
ab fill '[aria-label="Time limit in minutes"]' 5
ab fill '[aria-label="Find a place"]' 'Cubbon Park'
ab wait 'form ul button'
button 'Add Cubbon Park M G Road'
ab fill '[aria-label="Find a place"]' 'Urban Vault 468'
ab wait 'form ul button'
button 'Add Urban Vault 468 Parangi Palaya, Sector 2, HSR Layout'
ab select '[aria-label="Objective 2"]' weather
ab fill '[aria-label="Instructions 2"]' 'Choose rain'
ab screenshot "$out/builder.png"
button 'Save mission'
ab wait '[aria-label="Start Garden to office"]'
button 'Start Garden to office'
ab wait '[data-objective-ready=true]'
button Walk
ab wait --fn 'document.body.innerText.includes("1.7 m")'
ab wait --fn 'Array.from(document.querySelectorAll("button")).some(b=>b.innerText==="Go to stop")'
button 'Go to stop'
progress 'step===1'
progress 'travel==="Assisted"'
ab reload
ready
progress 'step===1'
progress 'travel==="Assisted"'
ab wait --fn 'Array.from(document.querySelectorAll("button")).some(b=>b.innerText==="Go to stop")'
button 'Go to stop'
progress 'step===2'
ab screenshot "$out/arrival.png"
button Environment
ab select 'dialog label.grid select:not([aria-label])' Rain
button Close
progress 'completed?.[0]?.startsWith("local-")'
ab screenshot "$out/complete.png"
progress 'history[0]?.travel==="Assisted"'
ab press n
button 'Discovery profile'
ab find text "Recent mission history" click --exact
ab wait --fn 'document.body.innerText.includes("Completed · Assisted")'
ab screenshot "$out/history.png"
button 'My missions'
ab wait '[aria-label="Replay Garden to office"]'
ab download '[aria-label="Saved missions"] article + div button:first-child' "$out/route.json"
ab upload 'input[type=file]' "$out/route.json"
ab wait --fn 'document.querySelector("[role=alert]")?.textContent.includes("already saved")'
button Delete
button 'Confirm delete'
ab set viewport 390 844
ab upload 'input[type=file]' "$out/route.json"
ab wait '[aria-label="Start Garden to office"]'
ab screenshot "$out/import.png"
ab errors
ab console | tail -c 500
