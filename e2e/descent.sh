#!/bin/sh
# Cold means a new browser session with no prior Walk. Warm returns via Fly.
set -eu
out=${1:?Supply a fresh folder}
mkdir "$out"
export AGENT_BROWSER_SESSION=atlas-descent-$$
ab(){ agent-browser "$@"; }
trap 'ab close >/dev/null' EXIT
for tier in Auto High Eco; do
  i=0
  while [ "$i" -lt "${ATLAS_REPEATS:-10}" ]; do
    i=$((i+1))
    ab open "${ATLAS_URL:-http://localhost:3130/}"
    ab set viewport 1280 800
    ab wait --fn '!!document.querySelector("[data-altitude]") && !document.querySelector("[role=status]")'
    ab press t
    ab fill 'input[type=date]' 2026-12-18
    ab fill 'input[type=time]' 12:00
    ab select 'dialog label.grid select:not([aria-label])' Clear
    ab select 'dialog label.flex select:not([aria-label])' "$tier"
    ab find role button click --name Pause --exact
    ab find role button click --name Close --exact
    ab wait --fn '!document.querySelector("dialog")'
    ab wait 1250
    ab eval "$(cat e2e/descent.js)" >"$out/$tier-$i.json"
    test -z "$(ab errors)"
    ab close
  done
done
