#!/bin/sh
set -eu
out=${1:?Supply a fresh capture directory}
mkdir "$out"
export AGENT_BROWSER_SESSION="atlas-night-$$"
ab(){ agent-browser "$@"; }
button(){ ab find role button click --exact --name "$1"; [ "$1" != Close ] || ab wait --fn '!document.querySelector("dialog")'; }
trap 'ab close >/dev/null' EXIT
ab open "${ATLAS_URL:-http://localhost:3130/}"
ab set viewport 1280 800
ab reload
ab wait --fn '!!document.querySelector("[data-altitude]") && !document.querySelector("[role=status]")'
button Environment
ab fill 'input[type=date]' 2026-12-18
ab select 'dialog label.grid select:not([aria-label])' Clear
button Pause
button Close
for t in 18 19 21 23 18 23; do
 button Environment
 ab fill 'input[type=time]' "$t:00"
 button Close
 ab wait 1500
 n=$t
 if test -f "$out/$n.png";then n=$t-return;fi
 ab screenshot "$out/$n.png"
done
test -z "$(ab errors)"
node e2e/night-road.mjs "$out"
