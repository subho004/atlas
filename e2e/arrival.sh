#!/bin/sh
# Matched shop approach and passenger trip from the audit street ledger.
set -eu
out=${1:?Supply a fresh folder}
mkdir "$out"
export AGENT_BROWSER_SESSION="atlas-arrival-$$"
ab(){ agent-browser "$@"; }
button(){ ab find role button click --exact --name "$1"; [ "$1" != Close ] || ab wait --fn '!document.querySelector("dialog")'; }
snap(){ ab screenshot "$out/$1.png"; }
trap 'ab close >/dev/null' EXIT
ab open "${ATLAS_URL:-http://localhost:3130/}"
ab set viewport 1360 850
ab reload
ab wait --fn '!!document.querySelector("[data-altitude]") && !document.querySelector("[role=status]")'
button Environment
ab fill 'input[type=date]' 2026-12-18
ab fill 'input[type=time]' 08:36
ab select 'dialog label.grid select:not([aria-label])' Clear
button Close
button Walk
ab wait --fn 'document.body.innerText.includes("1.7 m")'
button Bengaluru
ab wait '[data-tour]'
button '27th Main · shopfronts'
ab wait 3200
snap open
ab keydown w
ab wait 3400
snap approach
ab wait 2600
snap threshold
ab eval 'document.body.innerText.slice(0,400)'
ab keyup w
ab keydown s
ab wait 900
ab keyup s
snap retreat
ab set viewport 1440 864
button Environment
ab fill 'input[type=time]' 11:35
button Close
button Bengaluru
ab wait '[data-tour]'
button 'Service Road · crossing'
ab wait 1500
button 'Third-person walking'
snap crossing
ab wait '[aria-label="Hail auto"]'
button 'Hail auto'
ab wait 'input[type=search]'
ab fill 'input[type=search]' 'Stanza Living Bilbao House'
ab wait '[data-hit="place"]'
snap matches
button 'Stanza Living Bilbao House | PG in HSR Layout'
ab wait '[aria-label="Cancel route"]'
snap route
ab set viewport 390 844
button 'Choose destination'
ab wait '[aria-label="Current route"]'
snap details
button Close
ab wait 600
snap small
ab set viewport 1440 864
ab keydown w
if ! ab wait --fn 'document.body.innerText.includes("Arrived")' --timeout 60000;then
 snap stalled
 ab eval 'document.body.innerText'
 exit 1
fi
ab keyup w
snap arrival
button 'Exit vehicle'
ab wait --fn '!document.querySelector("[aria-label=\"Exit vehicle\"]")'
ab wait '[aria-label="Walk to destination"]'
snap walk
ab set viewport 320 800
button Radio
ab wait 400
snap final
button 'Dismiss walking direction'
ab eval 'if(document.querySelector("[aria-label=\"Walk to destination\"]"))throw Error("Stale direction")'
test -z "$(ab errors)"
ab eval 'if(performance.getEntriesByType("resource").some(e=>e.responseStatus>=400)) throw Error("Failed resource")'
