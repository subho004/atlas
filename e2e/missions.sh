#!/bin/sh
# Drive public controls. Read the profile for assertions only.
set -eu
export AGENT_BROWSER_SESSION="atlas-missions-$$"
ab(){ agent-browser "$@"; }
button(){ ab find role button click --exact --name "$1"; [ "$1" != Close ] || ab wait --fn '!document.querySelector("dialog")'; }
ready(){ ab wait --fn 'document.querySelector("[data-altitude]") && !document.querySelector("[role=status]")'; }
doneWith(){ ab wait --fn "JSON.parse(sessionStorage.getItem('atlas.discovery')||'{}').completed?.includes('$1')"; }
open(){ ab open "${ATLAS_URL:-http://localhost:3130/}"; ready; }
trap 'ab close >/dev/null' EXIT
open
# Observe readiness at the keydown itself without giving the dialog a grace delay.
ab eval 'document.addEventListener("keydown",e=>{if(e.key==="b")document.body.dataset.lensReady=String(!!document.querySelector("[data-mission-active=lens][data-objective-ready=true]"))},true)'
i=0
while [ "$i" -lt "${ATLAS_LENS_REPEATS:-1}" ]; do
 ab press n
 if [ "$i" = 0 ]; then button 'Start A change of perspective'; else button 'Replay A change of perspective'; fi
 if [ $((i%2)) = 1 ]; then ab wait 1100; fi
 ab press b
 ab eval '(()=>{const p=JSON.parse(sessionStorage.getItem("atlas.discovery")||"{}");if(document.body.dataset.lensReady!=="true"||p.active||p.completed?.length!==1||p.completed[0]!=="lens"||p.history[1]?.action!=="Started"||!["Completed","Replayed"].includes(p.history[0]?.action))throw Error("Camera goal unavailable or credited incorrectly");document.body.dataset.lensReady=""})()'
 i=$((i+1))
 echo "Lens activation $i passed"
done
ab press n
button 'Start A name on the map'
ab wait --fn '!document.querySelector("dialog[open]")'
ab press m
ab fill 'input[type=search]' urbanvault477
ab wait '[data-hit="place"]'
button 'Urban Vault 477'
doneWith find
ab press n
button 'Start First footsteps'
ab wait --fn '!document.querySelector("dialog[open]")'
ab reload
ready
ab press n
button 'Abandon mission'
ab eval 'const p=JSON.parse(sessionStorage.getItem("atlas.discovery")); if(p.active||p.completed.length!==2)throw Error("Session mismatch")'
ab errors
ab close
open
ab press n
ab eval 'if(JSON.parse(sessionStorage.getItem("atlas.discovery")||"{}").completed?.length)throw Error("Progress leaked across sessions")'
