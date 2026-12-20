#!/bin/sh
# Local save, actual navigation, session recovery and file exchange.
set -eu
out="${1:?Supply an unused capture directory}"
mkdir "$out"
export AGENT_BROWSER_SESSION="my-missions-$$"
ab(){ agent-browser "$@"; }
button(){ ab find role button click --exact --name "$1"; }
ready(){ ab wait --fn '!!document.querySelector("[data-altitude]") && !document.querySelector("[role=status]")'; }
progress(){ ab wait --fn "JSON.parse(sessionStorage.getItem('atlas.discovery')||'{}').$1"; }
trap 'ab close >/dev/null' EXIT
ab open "${ATLAS_URL:-http://localhost:3130/}"
ab set viewport 1360 860
ab reload
ready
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
ab wait --fn 'Array.from(document.querySelectorAll("button")).some(b=>b.innerText==="Go to stop")'
button 'Go to stop'
progress 'step===1'
ab reload
ready
progress 'step===1'
ab wait --fn 'Array.from(document.querySelectorAll("button")).some(b=>b.innerText==="Go to stop")'
button 'Go to stop'
progress 'step===2'
ab screenshot "$out/arrival.png"
button Environment
ab select 'dialog label.grid select:not([aria-label])' Rain
button Close
progress 'completed?.[0]?.startsWith("local-")'
ab screenshot "$out/complete.png"
ab press n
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
